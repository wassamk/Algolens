import mongoose from 'mongoose';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import { db } from '../models/index.ts';
import { badRequest, notFound } from './http.js';

export const MAX_BYTES = 1024 * 1024;   // AIML-8: 1 MB
export const MAX_ROWS = 500;            // AIML-8 / SRS 6.1
export const MAX_COLUMNS = 20;
export const MAX_LEARNER_DATASETS = 10; // BR-8

// multipart/form-data, field name "file", kept in memory (files are at most 1 MB).
export const csvUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_BYTES, files: 1 },
}).single('file');

// Wraps multer so its errors use the API's error format.
export function receiveCsv(req, res, next) {
    csvUpload(req, res, (err) => {
        if (err?.code === 'LIMIT_FILE_SIZE') return next(badRequest('File is larger than 1 MB', { file: 'Max 1 MB' }));
        if (err) return next(badRequest(err.message, { file: 'Upload failed' }));
        next();
    });
}

const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'datasets' });

const isNumeric = (v) => v.trim() !== '' && Number.isFinite(Number(v));

// One pass per column: count empty cells and stop testing numbers after the first non-numeric value.
function describeColumns(header, rows) {
    return header.map((name, i) => {
        let missing = 0;
        let present = 0;
        let numeric = true;
        for (const r of rows) {
            const v = r[i] ?? '';
            if (v === '') missing++;
            else {
                present++;
                if (numeric && !isNumeric(v)) numeric = false;
            }
        }
        return { name, type: present && numeric ? 'numeric' : 'categorical', missing };
    });
}

// SEC-8: neutralise cells that a spreadsheet would treat as a formula (but leave numbers like -3 alone).
const neutralise = (v) => (/^[=+\-@\t\r]/.test(v) && !isNumeric(v) ? `'${v}` : v);

// AIML-8 / AIML-9: parse and validate an uploaded CSV. Returns cleaned rows and column info.
export function parseCsv(file) {
    if (!file) throw badRequest('A CSV file is required', { file: 'Required' });
    const nameOk = /\.csv$/i.test(file.originalname);
    const typeOk = ['text/csv', 'application/vnd.ms-excel', 'text/plain', 'application/octet-stream'].includes(file.mimetype);
    if (!nameOk || !typeOk) throw badRequest('Only .csv files are accepted', { file: 'Must be a CSV file' });

    let records;
    try {
        records = parse(file.buffer.toString('utf8'), { bom: true, skip_empty_lines: true, trim: true, relax_column_count: false });
    } catch (e) {
        throw badRequest(`This is not a valid CSV file: ${e.message}`, { file: 'Invalid CSV' });
    }
    if (records.length < 2) throw badRequest('The file needs a header row and at least one data row', { file: 'No data' });

    const [header, ...rows] = records;
    const fields = {};
    if (header.length > MAX_COLUMNS) fields.columns = `At most ${MAX_COLUMNS} columns (found ${header.length})`;
    if (rows.length > MAX_ROWS) fields.rows = `At most ${MAX_ROWS} rows (found ${rows.length})`;
    if (header.some((h) => !h)) fields.header = 'Every column needs a name';
    if (new Set(header).size !== header.length) fields.header = 'Column names must be unique';
    if (Object.keys(fields).length) throw badRequest('The file exceeds the dataset limits', fields);

    return { header, rows: rows.map((r) => r.map(neutralise)), columns: describeColumns(header, rows) };
}

export async function storeCsv(filename, header, rows) {
    const csv = stringify([header, ...rows]);
    return new Promise((resolve, reject) => {
        const stream = bucket().openUploadStream(filename, { contentType: 'text/csv' });
        stream.once('error', reject);
        stream.once('finish', () => resolve(stream.id));
        stream.end(Buffer.from(csv, 'utf8'));
    });
}

export async function readCsv(fileRef) {
    const chunks = [];
    for await (const chunk of bucket().openDownloadStream(fileRef)) chunks.push(chunk);
    const [header, ...rows] = parse(Buffer.concat(chunks).toString('utf8'), { skip_empty_lines: true });
    return { header, rows };
}

export async function removeFile(fileRef) {
    try {
        await bucket().delete(fileRef);
    } catch (e) {
        if (!/File not found/i.test(e.message)) throw e;
    }
}

export async function removeDatasetsOwnedBy(ownerId) {
    const sets = await db.Dataset.find({ owner_id: ownerId }, 'file_ref').lean();
    await Promise.all(sets.map((d) => removeFile(d.file_ref)));
    await db.Dataset.deleteMany({ owner_id: ownerId });
}

// Response with metadata, detected column types and the first rows (AIML-8 preview).
export async function datasetWithPreview(dataset, previewRows = 20) {
    const { header, rows } = await readCsv(dataset.file_ref);
    return { dataset, columns: describeColumns(header, rows), preview: rows.slice(0, previewRows) };
}

export async function createDataset({ file, name, ownerId }) {
    const { header, rows, columns } = parseCsv(file);
    const datasetName = (typeof name === 'string' && name.trim()) || file.originalname.replace(/\.csv$/i, '');
    if (datasetName.length > 100) throw badRequest('Invalid name', { name: 'At most 100 characters' });
    const fileRef = await storeCsv(file.originalname, header, rows);
    try {
        const dataset = await db.Dataset.create({
            owner_id: ownerId ?? undefined,
            name: datasetName,
            file_ref: fileRef,
            row_count: rows.length,
            columns: header,
            uploaded_at: new Date(),
        });
        return { dataset, columns, preview: rows.slice(0, 20) };
    } catch (e) {
        await removeFile(fileRef);
        throw e;
    }
}

export async function replaceDatasetFile(dataset, file, name) {
    const { header, rows, columns } = parseCsv(file);
    const oldRef = dataset.file_ref;
    dataset.file_ref = await storeCsv(file.originalname, header, rows);
    dataset.row_count = rows.length;
    dataset.columns = header;
    dataset.uploaded_at = new Date();
    if (typeof name === 'string' && name.trim()) dataset.name = name.trim();
    await dataset.save();
    await removeFile(oldRef);
    return { dataset, columns, preview: rows.slice(0, 20) };
}

export async function findDatasetFor(id, ownerId) {
    const ds = await db.Dataset.findOne({ _id: id, $or: [{ owner_id: null }, { owner_id: ownerId }] });
    if (!ds) throw notFound('Dataset');
    return ds;
}
