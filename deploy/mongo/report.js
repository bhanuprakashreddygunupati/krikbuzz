// Storage report for the Krikbuzz database: document counts, sizes, and what the expiry window implies.
// Run it after a day or two of play, and again before you pick a hosting tier.
//
//   mongosh "$MONGODB_URI" deploy/mongo/report.js

const MB = 1024 * 1024;
const BALL_EVERY_SECONDS = 15; // BALL_INTERVAL in application.yml; change to match your server (2 for the code default)
const SECONDS_PER_DAY = 24 * 60 * 60;
const HISTORY_DAYS = 7; // krikbuzz.retention.history default

const names = db.getCollectionNames().sort();
print(`${'collection'.padEnd(18)} ${'documents'.padStart(11)} ${'avg doc'.padStart(9)} ${'data MB'.padStart(9)} ${'index MB'.padStart(9)}`);
let total = 0;
for (const name of names) {
  const stats = db.getCollection(name).stats();
  const data = (stats.size ?? 0) / MB;
  const index = (stats.totalIndexSize ?? 0) / MB;
  total += data + index;
  print(`${name.padEnd(18)} ${String(stats.count ?? 0).padStart(11)} ${String(Math.round(stats.avgObjSize ?? 0)).padStart(9)} ${data.toFixed(1).padStart(9)} ${index.toFixed(1).padStart(9)}`);
}
print(`\nTotal on disk (data and indexes): ${total.toFixed(1)} MB`);

const ballStats = db.getCollection('balls').stats();
if (ballStats.count) {
  const ballsInWindow = (HISTORY_DAYS * SECONDS_PER_DAY) / BALL_EVERY_SECONDS;
  const projected = (ballStats.avgObjSize * ballsInWindow) / MB;
  print(`\nBalls: about ${ballsInWindow.toLocaleString('en-US')} documents in a full ${HISTORY_DAYS}-day window`);
  print(`       at ${Math.round(ballStats.avgObjSize)} bytes each, that is about ${projected.toFixed(0)} MB of ball data before indexes.`);
}
const records = db.getCollection('match_records').stats();
if (records.count) {
  print(`\nRecords: ${records.count} finished games kept, about ${Math.round(records.avgObjSize / 1024)} KB each. They are never expired by default.`);
}
print('\nCompare the total with your hosting tier. The free Atlas tier (M0) gives about 512 MB of storage.');
