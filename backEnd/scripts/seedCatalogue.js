// Seeds the catalogue (CAT-1, CAT-7, CAT-9): the five courses, the DSA topics and their algorithms.
// Run from backEnd/: npm run seed:catalogue
//
// Idempotent: courses are matched by code, topics by course + name and algorithms by slug, and
// updated in place, so running it again only brings the database in line with this file. It
// never deletes anything (runs, bookmarks and feedback reference algorithms by id).
//
// Algorithms that already have a module in the web client take their name, summary, pseudocode,
// complexity, difficulty and guest access from the module's meta (the single source of truth for
// the page); the others are described here until their module is written.
import 'dotenv/config';
import mongoose from 'mongoose';
import { binarySearch } from '../../frontEnd/src/engine/courses/dsa/binarySearch.ts';
import { binarySearchTree } from '../../frontEnd/src/engine/courses/dsa/binarySearchTree.ts';
import { bubbleSort } from '../../frontEnd/src/engine/courses/dsa/bubbleSort.ts';
import { countingSort } from '../../frontEnd/src/engine/courses/dsa/countingSort.ts';
import { heapSort } from '../../frontEnd/src/engine/courses/dsa/heapSort.ts';
import { insertionSort } from '../../frontEnd/src/engine/courses/dsa/insertionSort.ts';
import { mergeSort } from '../../frontEnd/src/engine/courses/dsa/mergeSort.ts';
import { quickSort } from '../../frontEnd/src/engine/courses/dsa/quickSort.ts';
import { selectionSort } from '../../frontEnd/src/engine/courses/dsa/selectionSort.ts';

const { db } = await import('../models/index.ts');

// Course codes match the web client's course slugs (lower-cased, "/" → "-").
const COURSES = [
    { code: 'DSA', name: 'Data Structures & Algorithms' },
    { code: 'DAA', name: 'Design & Analysis of Algorithms' },
    { code: 'OS', name: 'Operating Systems' },
    { code: 'DBMS', name: 'DBMS Transactions' },
    { code: 'AI/ML', name: 'AI & Machine Learning' },
];

/** An algorithm document from a client module's meta. */
const fromModule = (module, extra = {}) => ({
    name: module.meta.name,
    slug: module.meta.slug,
    summary: module.meta.summary,
    pseudocode: module.meta.pseudocode.join('\n'),
    time_best: module.meta.complexity.best,
    time_average: module.meta.complexity.average,
    time_worst: module.meta.complexity.worst,
    space_complexity: module.meta.complexity.space,
    difficulty: module.meta.difficulty,
    max_input_size: module.inputLimits.max,
    guest_access: module.meta.guestAccess,
    ...extra,
});

const lines = (...l) => l.join('\n');

// DSA topics in display order, each with its algorithms.
const DSA_TOPICS = [
    {
        name: 'Sorting',
        algorithms: [
            fromModule(selectionSort),
            fromModule(bubbleSort),
            fromModule(insertionSort),
            fromModule(mergeSort),
            fromModule(quickSort),
            fromModule(heapSort),
            fromModule(countingSort),
        ],
    },
    {
        name: 'Searching',
        algorithms: [
            {
                name: 'Linear search',
                slug: 'linear-search',
                summary: 'Checks each value from the start until it finds the target or runs out of values.',
                pseudocode: lines(
                    'for i ← 0 to n − 1',
                    '  if A[i] = target: return i',
                    'return not found',
                ),
                time_best: 'O(1)', time_average: 'O(n)', time_worst: 'O(n)', space_complexity: 'O(1)',
                difficulty: 'BEGINNER', max_input_size: 16, guest_access: true,
            },
            fromModule(binarySearch),
            {
                name: 'Fuzzy search',
                slug: 'fuzzy-search',
                summary: 'Ranks words by how few single-letter edits (insert, delete, replace) turn them into the query.',
                pseudocode: lines(
                    'for each word w in the list',
                    '  D[i][0] ← i; D[0][j] ← j',
                    '  for i ← 1 to |query|, j ← 1 to |w|',
                    '    cost ← 0 if query[i] = w[j] else 1',
                    '    D[i][j] ← min(D[i−1][j] + 1, D[i][j−1] + 1, D[i−1][j−1] + cost)',
                    '  distance(w) ← D[|query|][|w|]',
                    'return the words in order of distance',
                ),
                time_best: 'O(n · m · k)', time_average: 'O(n · m · k)', time_worst: 'O(n · m · k)', space_complexity: 'O(m · k)',
                difficulty: 'INTERMEDIATE', max_input_size: 10, guest_access: false,
            },
            {
                name: 'Ternary search',
                slug: 'ternary-search',
                summary: 'Splits a sorted range into three parts with two midpoints and keeps only the part that can hold the target.',
                pseudocode: lines(
                    'lo ← 0; hi ← n − 1',
                    'while lo ≤ hi',
                    '  m1 ← lo + ⌊(hi − lo) / 3⌋; m2 ← hi − ⌊(hi − lo) / 3⌋',
                    '  if A[m1] = target: return m1',
                    '  if A[m2] = target: return m2',
                    '  if target < A[m1]: hi ← m1 − 1',
                    '  else if target > A[m2]: lo ← m2 + 1',
                    '  else: lo ← m1 + 1; hi ← m2 − 1',
                    'return not found',
                ),
                time_best: 'O(1)', time_average: 'O(log n)', time_worst: 'O(log n)', space_complexity: 'O(1)',
                difficulty: 'INTERMEDIATE', max_input_size: 16, guest_access: false,
            },
        ],
    },
    {
        name: 'Data Structures',
        algorithms: [
            {
                name: 'Linked list',
                slug: 'linked-list',
                summary: 'A chain of nodes, each holding a value and a pointer to the next: insert, delete and search by following the pointers.',
                pseudocode: lines(
                    'insertFront(x): node ← new Node(x); node.next ← head; head ← node',
                    'search(x)',
                    '  cur ← head',
                    '  while cur ≠ null',
                    '    if cur.value = x: return cur',
                    '    cur ← cur.next',
                    '  return not found',
                    'delete(x): find the node before x, then prev.next ← prev.next.next',
                ),
                time_best: 'O(1)', time_average: 'O(n)', time_worst: 'O(n)', space_complexity: 'O(n)',
                difficulty: 'BEGINNER', max_input_size: 10, guest_access: false,
            },
            fromModule(binarySearchTree),
            {
                name: 'AVL tree',
                slug: 'avl-tree',
                summary: 'A binary search tree that rotates nodes after each insert or delete so the two sides never differ in height by more than one.',
                pseudocode: lines(
                    'insert(node, x)',
                    '  insert x as in a binary search tree',
                    '  update node.height',
                    '  balance ← height(node.left) − height(node.right)',
                    '  if balance > 1 and x < node.left.value: rotateRight(node)',
                    '  if balance < −1 and x > node.right.value: rotateLeft(node)',
                    '  if balance > 1 and x > node.left.value: rotateLeft(node.left); rotateRight(node)',
                    '  if balance < −1 and x < node.right.value: rotateRight(node.right); rotateLeft(node)',
                ),
                time_best: 'O(log n)', time_average: 'O(log n)', time_worst: 'O(log n)', space_complexity: 'O(n)',
                difficulty: 'ADVANCED', max_input_size: 15, guest_access: false,
            },
            {
                name: 'Heap',
                slug: 'heap',
                summary: 'A complete binary tree stored in an array where every parent is at least as large as its children: insert and remove the maximum.',
                pseudocode: lines(
                    'insert(x)',
                    '  A[n] ← x; i ← n; n ← n + 1',
                    '  while i > 0 and A[parent(i)] < A[i]',
                    '    swap A[i] and A[parent(i)]; i ← parent(i)',
                    'extractMax()',
                    '  max ← A[0]; A[0] ← A[n − 1]; n ← n − 1',
                    '  siftDown(0)',
                    '  return max',
                ),
                time_best: 'O(1)', time_average: 'O(log n)', time_worst: 'O(log n)', space_complexity: 'O(n)',
                difficulty: 'INTERMEDIATE', max_input_size: 15, guest_access: false,
            },
        ],
    },
    {
        name: 'Hashing',
        algorithms: [
            {
                name: 'Hash table',
                slug: 'hash-table',
                summary: 'Turns each key into a bucket index with a hash function, so inserts and lookups go straight to the right place.',
                pseudocode: lines(
                    'h(key) ← key mod m',
                    'insert(key)',
                    '  b ← h(key)',
                    '  if key is not in bucket b: add key to bucket b',
                    'search(key)',
                    '  b ← h(key)',
                    '  return whether key is in bucket b',
                    'delete(key): remove key from bucket h(key)',
                ),
                time_best: 'O(1)', time_average: 'O(1)', time_worst: 'O(n)', space_complexity: 'O(n)',
                difficulty: 'INTERMEDIATE', max_input_size: 12, guest_access: false,
            },
        ],
    },
];

const upsert = (model, filter, doc) =>
    model.findOneAndUpdate(filter, { $set: doc }, { upsert: true, returnDocument: 'after', runValidators: true });

const courses = {};
for (const [i, c] of COURSES.entries()) {
    courses[c.code] = await upsert(db.Course, { code: c.code }, { ...c, display_order: i + 1, is_published: true });
}

let algorithmCount = 0;
for (const [i, t] of DSA_TOPICS.entries()) {
    const topic = await upsert(
        db.Topic,
        { course_id: courses.DSA._id, name: t.name },
        { course_id: courses.DSA._id, name: t.name, display_order: i + 1, is_published: true },
    );
    for (const a of t.algorithms) {
        await upsert(db.Algorithm, { slug: a.slug }, { ...a, topic_id: topic._id, is_published: true });
        algorithmCount++;
    }
}

console.log(`Seeded ${COURSES.length} courses, ${DSA_TOPICS.length} DSA topics, ${algorithmCount} algorithms.`);
await mongoose.disconnect();
