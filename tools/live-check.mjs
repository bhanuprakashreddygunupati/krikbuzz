#!/usr/bin/env node
/**
 * Live fan-out check for the match feed.
 *
 *   1. Many fans watch the live feed at once. Every ball must reach every fan, and the last fan to receive a ball
 *      must get it within one second of the first.
 *   2. A fan that reconnects with ?since=<seq> must get every ball after that seq, in order, with no duplicates,
 *      before the live balls.
 *
 * Uses the plain JSON stream (/ws?matchId=...), so no STOMP client is needed. Node 22 or later.
 *
 *   node tools/live-check.mjs https://your-site.example --match demo --clients 50 --seconds 60
 *
 * The latency figure compares the server's ball timestamp with each fan's clock. If the two clocks differ, the
 * figure carries that offset, so the spread between fans is the number to trust.
 * Exit code 0 means every check passed; 1 means at least one failed.
 */

const args = parseArgs(process.argv.slice(2));
const CLIENTS = Number(args.clients ?? 50);
const SECONDS = Number(args.seconds ?? 60);
const MATCH = args.match ?? 'demo';
const ONE_SECOND_MS = 1000;
const REPLAY_CHECK_SECONDS = 10;

if (!args.base) {
  console.error('Usage: node tools/live-check.mjs <site-url> [--match demo] [--clients 50] [--seconds 60]');
  process.exit(2);
}

const wsBase = args.base.replace(/^http/, 'ws').replace(/\/$/, '');

function parseArgs(list) {
  const out = { base: list.find((item) => !item.startsWith('--')) };
  for (let i = 0; i < list.length; i++) {
    if (list[i].startsWith('--')) out[list[i].slice(2)] = list[i + 1];
  }
  return out;
}

/** Opens one fan. Every ball message is stored with the time this fan received it. */
function openFan(since) {
  const query = since === undefined ? '' : `&since=${since}`;
  const socket = new WebSocket(`${wsBase}/ws?matchId=${encodeURIComponent(MATCH)}${query}`);
  const fan = { socket, balls: [], errors: 0, closed: false };
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.type !== 'ball') return;
    fan.balls.push({ seq: message.seq, receivedMs: Date.now(), at: Date.parse(message.at) });
  };
  socket.onerror = () => { fan.errors++; };
  socket.onclose = () => { fan.closed = true; };
  return new Promise((resolve, reject) => {
    socket.onopen = () => resolve(fan);
    socket.onerror = () => reject(new Error(`could not open ${socket.url}`));
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const median = (values) => {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

const failures = [];
const check = (ok, message) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${message}`);
  if (!ok) failures.push(message);
};

async function liveFanout() {
  console.log(`\nOpening ${CLIENTS} live fans on ${wsBase} for ${SECONDS}s...`);
  const fans = await Promise.all(Array.from({ length: CLIENTS }, () => openFan()));
  await sleep(SECONDS * 1000);
  fans.forEach((fan) => fan.socket.close());

  const bySeq = new Map();
  for (const [index, fan] of fans.entries()) {
    for (const ball of fan.balls) {
      if (!bySeq.has(ball.seq)) bySeq.set(ball.seq, []);
      bySeq.get(ball.seq).push({ fan: index, ...ball });
    }
  }
  const seqs = [...bySeq.keys()].sort((a, b) => a - b);
  console.log(`Balls seen: ${seqs.length} (seq ${seqs[0]}–${seqs.at(-1)})`);

  const missing = seqs.filter((seq) => bySeq.get(seq).length < CLIENTS);
  check(seqs.length > 0, 'at least one ball arrived during the window');
  check(missing.length === 0, `every ball reached every fan (${missing.length} ball(s) short)`);

  const spreads = seqs.map((seq) => {
    const times = bySeq.get(seq).map((ball) => ball.receivedMs);
    return Math.max(...times) - Math.min(...times);
  });
  const worstSpread = Math.max(...spreads);
  check(worstSpread <= ONE_SECOND_MS, `last fan got each ball within 1 s of the first (worst ${worstSpread} ms)`);

  const lateness = seqs.flatMap((seq) => bySeq.get(seq).map((ball) => ball.receivedMs - ball.at)).filter(Number.isFinite);
  console.log(`      receipt minus server timestamp: median ${median(lateness)} ms, worst ${Math.max(...lateness)} ms` +
    ' (includes any clock offset between this machine and the server)');

  const orderOk = fans.every((fan) => fan.balls.every((ball, i, list) => i === 0 || ball.seq > list[i - 1].seq));
  check(orderOk, 'every fan received balls in increasing seq order, with no repeats');
  check(fans.every((fan) => fan.errors === 0), 'no fan saw a socket error');
  return seqs;
}

async function reconnectReplay(seqs) {
  const latest = seqs.at(-1);
  const since = Math.max(seqs[0], latest - 10);
  console.log(`\nReconnecting one fan with since=${since} (it should get every ball after that)...`);
  const fan = await openFan(since);
  await sleep(REPLAY_CHECK_SECONDS * 1000);
  fan.socket.close();

  const got = fan.balls.map((ball) => ball.seq);
  const expectedFirst = since + 1;
  check(got[0] === expectedFirst, `replay starts at seq ${expectedFirst} (got ${got[0]})`);
  const contiguous = got.every((seq, i) => i === 0 || seq === got[i - 1] + 1);
  check(contiguous, 'replayed and live balls form one unbroken, ordered run');
  check(got.length > 0 && got.at(-1) >= latest, `reached the live edge (last seq ${got.at(-1)} ≥ ${latest})`);
}

try {
  const seqs = await liveFanout();
  await reconnectReplay(seqs);
} catch (error) {
  failures.push(String(error.message ?? error));
  console.log(`FAIL  ${error.message ?? error}`);
}

console.log(failures.length === 0 ? '\nAll live checks passed.' : `\n${failures.length} check(s) failed.`);
process.exit(failures.length === 0 ? 0 : 1);
