// One-off migration of existing accounts to Better Auth (lib/betterAuth.js).
//
//   node scripts/migrateToBetterAuth.js           dry run: reports what would change, writes nothing
//   node scripts/migrateToBetterAuth.js --apply   performs the migration
//   add --only=<email> to migrate a single account (no index or collection is dropped then)
//
// For every user:
//   - password_hash (bcrypt) -> a `credential` row in `accounts` (Better Auth verifies it with
//     bcrypt, so existing passwords keep working),
//   - google_id -> a `google` row in `accounts`,
//   - two_factor_enabled: true (SEC: two-step login is mandatory) and updated_at,
//   - then password_hash and google_id are removed from the user.
// Afterwards the `google_id_1` index on users and the old `authtokens` collection (refresh tokens,
// open links and codes of the JWT version) are dropped: everyone signs in again once.
// Idempotent: users that already have their account rows are skipped. Back up `users` first.
import 'dotenv/config';
import mongoose from 'mongoose';

const apply = process.argv.includes('--apply');
const only = process.argv.find((a) => a.startsWith('--only='))?.slice('--only='.length).trim().toLowerCase();
const { db } = await import('../models/index.ts');
const users = db.User.collection;          // raw collection: the schema no longer has the old fields
const accounts = db.Account.collection;
const now = new Date();

const stats = { users: 0, credential: 0, google: 0, twoFactorFlag: 0, cleaned: 0 };

try {
    const cursor = users.find(only ? { email: only } : {}, { projection: { password_hash: 1, google_id: 1, two_factor_enabled: 1, updated_at: 1, created_at: 1 } });
    for await (const user of cursor) {
        stats.users++;
        const existing = await accounts.find({ userId: user._id }, { projection: { providerId: 1 } }).toArray();
        const has = (provider) => existing.some((a) => a.providerId === provider);
        const rows = [];
        if (user.password_hash && !has('credential')) {
            rows.push({ userId: user._id, providerId: 'credential', accountId: String(user._id), password: user.password_hash, createdAt: now, updatedAt: now });
            stats.credential++;
        }
        if (user.google_id && !has('google')) {
            rows.push({ userId: user._id, providerId: 'google', accountId: user.google_id, createdAt: now, updatedAt: now });
            stats.google++;
        }
        const set = {};
        if (user.two_factor_enabled !== true) { set.two_factor_enabled = true; stats.twoFactorFlag++; }
        if (!user.updated_at) set.updated_at = user.created_at ?? now;
        const unset = {};
        if ('password_hash' in user) unset.password_hash = '';
        if ('google_id' in user) unset.google_id = '';
        if (Object.keys(unset).length) stats.cleaned++;

        if (!apply) continue;
        // Account rows first: the old fields are only removed once their copies exist.
        if (rows.length) await accounts.insertMany(rows);
        const update = {};
        if (Object.keys(set).length) update.$set = set;
        if (Object.keys(unset).length) update.$unset = unset;
        if (Object.keys(update).length) await users.updateOne({ _id: user._id }, update);
    }

    const indexes = await users.indexes();
    const hasGoogleIndex = indexes.some((i) => i.name === 'google_id_1');
    const hasAuthTokens = (await mongoose.connection.db.listCollections({ name: 'authtokens' }).toArray()).length > 0;
    const authTokenCount = hasAuthTokens ? await mongoose.connection.db.collection('authtokens').countDocuments() : 0;

    console.log(`${apply ? 'Migrated' : 'Dry run (nothing written)'}:`);
    console.log(`  users scanned:                  ${stats.users}`);
    console.log(`  credential accounts to create:  ${stats.credential}`);
    console.log(`  google accounts to create:      ${stats.google}`);
    console.log(`  users to set two_factor_enabled:${String(stats.twoFactorFlag).padStart(4)}`);
    console.log(`  users with old fields to remove:${String(stats.cleaned).padStart(4)}`);
    console.log(`  users index google_id_1:        ${hasGoogleIndex ? (apply ? 'dropped' : 'will be dropped') : 'not present'}`);
    console.log(`  authtokens collection:          ${hasAuthTokens ? `${authTokenCount} rows, ${apply ? 'dropped' : 'will be dropped'}` : 'not present'}`);

    if (apply && !only) {
        if (hasGoogleIndex) await users.dropIndex('google_id_1');
        if (hasAuthTokens) await mongoose.connection.db.dropCollection('authtokens');
    } else {
        console.log('\nRun again with --apply to perform the migration.');
    }
} finally {
    await mongoose.disconnect();
}
