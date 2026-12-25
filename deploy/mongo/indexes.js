// Krikbuzz MongoDB indexes: the ones the app's queries need that it does not create at startup, plus cleanup of
// expired verification codes. Safe to run again: an index that already exists with the same keys and options is kept.
//
//   mongosh "$MONGODB_URI" deploy/mongo/indexes.js
//
// The app already creates its own indexes at startup (backend/src/main/java/com/krikbuzz/config/MongoIndexes.java):
// balls, predictions, chat, commentary, users, and the expiry of balls, commentary and chat after the history window.
// Those are not repeated here. Run this once after the first deploy, and again after any app change to the queries.

const plan = [
  // Innings summaries of one match cycle, read on every match page (InningsSummaryRepository).
  { collection: 'summaries', keys: { matchId: 1, cycle: 1, innings: 1 }, options: {} },
  // Wicket alerts: every wicket reads the subscriptions of one match (PushService.on). Without this it scans them all.
  { collection: 'pushSubscriptions', keys: { matchId: 1 }, options: {} },
  // A push endpoint is one subscription (PushSubscription.endpoint is unique).
  { collection: 'pushSubscriptions', keys: { endpoint: 1 }, options: { unique: true } },
  // The record book of one match, newest first (MatchRecordRepository.findByMatchIdOrderByEndedAtDesc).
  { collection: 'match_records', keys: { matchId: 1, endedAt: -1 }, options: {} },
  // A verification code is refused after expiresAt, so MongoDB can delete it then. The app answers the same way
  // whether the code is missing or expired (AuthService), so nothing changes for the fan.
  { collection: 'verifications', keys: { expiresAt: 1 }, options: { expireAfterSeconds: 0 } },
];

let failed = false;
for (const { collection, keys, options } of plan) {
  try {
    const name = db.getCollection(collection).createIndex(keys, options);
    print(`ok     ${collection}  ${name}`);
  } catch (error) {
    failed = true;
    print(`ERROR  ${collection}  ${error.message}`);
  }
}

// Retention: the app expires balls, commentary and chat after the history window (default 7 days). Show what the
// server has, so a changed window is noticed before the disk fills.
const SEVEN_DAYS = 7 * 24 * 60 * 60;
for (const [collection, field] of [['balls', 'createdAt'], ['commentary', 'createdAt'], ['chat', 'timestamp']]) {
  const ttl = db.getCollection(collection).getIndexes().find((index) => index.key[field] !== undefined && index.expireAfterSeconds !== undefined);
  if (!ttl) {
    print(`WARN   ${collection}: no expiry index on ${field} yet (the app creates it at startup)`);
  } else if (ttl.expireAfterSeconds !== SEVEN_DAYS) {
    print(`NOTE   ${collection}: expires after ${ttl.expireAfterSeconds} s, not the default 7 days`);
  } else {
    print(`ok     ${collection}: expires after 7 days`);
  }
}

// Optional, off by default: finished games are kept for good. Uncomment to delete records after 180 days. This
// removes them from the record book for every fan, so decide that on purpose.
// db.getCollection('match_records').createIndex({ endedAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

print('\nIndexes now:');
for (const collection of [...new Set(plan.map((entry) => entry.collection))]) {
  for (const index of db.getCollection(collection).getIndexes()) {
    print(`  ${collection.padEnd(18)} ${index.name.padEnd(28)} ${JSON.stringify(index.key)}${index.unique ? ' unique' : ''}${index.expireAfterSeconds !== undefined ? ` ttl=${index.expireAfterSeconds}` : ''}`);
  }
}

if (failed) {
  print('\nSome indexes could not be created. Read the ERROR lines above, then run this script again.');
  quit(1);
}
print('\nDone.');
