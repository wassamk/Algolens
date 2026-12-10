import dns from 'node:dns';
import mongoose, {type Model} from 'mongoose';

import {Algorithm} from './Algorithm.ts'
import {AlgorithmParameter} from './AlgorithmParameter.ts'
import {AuditLog} from './AuditLog.ts'
import {Topic} from './Topic.ts'
import {User} from './User.ts'
import {Session} from './Session.ts'
import {Account} from './Account.ts'
import {Verification} from './Verification.ts'
import {TwoFactor} from './TwoFactor.ts'
import {Bookmark} from './Bookmark.ts'
import {Course} from './Course.ts'
import {Dataset} from './Dataset.ts'
import {Feedback} from './Feedback.ts'
import {PresetExample} from './PresetExample.ts'
import {SimulationRun} from './SimulationRun.ts'
import {Export} from './Export.ts'

import type {
    Algorithm as AlgorithmType,
    AlgorithmParameter as AlgorithmParameterType,
    AuditLog as AuditLogType,
    Topic as TopicType,
    User as UserType,
    Session as SessionType,
    Account as AccountType,
    Verification as VerificationType,
    TwoFactor as TwoFactorType,
    Bookmark as BookmarkType,
    Course as CourseType,
    Dataset as DatasetType,
    Feedback as FeedbackType,
    PresetExample as PresetExampleType,
    SimulationRun as SimulationRunType,
    Export as ExportType,
} from '../types.ts'


const uri = process.env.MONGODB_URI;

// On the dev machine Node's own DNS lookup refuses the SRV query that mongodb+srv://
// needs (ECONNREFUSED querySrv), so resolve through the servers listed in DNS_SERVERS.
const dnsServers = process.env.DNS_SERVERS?.split(',').map((s) => s.trim()).filter(Boolean);
if (dnsServers?.length) dns.setServers(dnsServers);


let connectionPromise: Promise<typeof mongoose> | null = null;

async function ensureConnection() {
    if (!uri) {
        throw new Error('MONGODB_URI is not defined');
    }
    if (!connectionPromise) {
        connectionPromise = mongoose.connect(uri);
    }
    return connectionPromise;
}

await ensureConnection();

export const db = {
    Algorithm,
    AlgorithmParameter,
    AuditLog,
    Topic,
    User,
    Session,
    Account,
    Verification,
    TwoFactor,
    Bookmark,
    Course,
    Dataset,
    Feedback,
    PresetExample,
    SimulationRun,
    Export
} satisfies {
    Algorithm: Model<AlgorithmType>,
    AlgorithmParameter: Model<AlgorithmParameterType>,
    AuditLog: Model<AuditLogType>,
    Topic: Model<TopicType>,
    User: Model<UserType>,
    Session: Model<SessionType>,
    Account: Model<AccountType>,
    Verification: Model<VerificationType>,
    TwoFactor: Model<TwoFactorType>,
    Bookmark: Model<BookmarkType>,
    Course: Model<CourseType>,
    Dataset: Model<DatasetType>,
    Feedback: Model<FeedbackType>,
    PresetExample: Model<PresetExampleType>,
    SimulationRun: Model<SimulationRunType>,
    Export: Model<ExportType>
};