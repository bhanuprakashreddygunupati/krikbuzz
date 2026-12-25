#!/usr/bin/env node
/**
 * HTTP load check for the API. It fails when any request is not 2xx or the 99th-percentile latency is over the
 * limit, so a run that only hits error pages cannot pass.
 *
 *   node tools/http-load.mjs http://localhost:8080 --paths /api/home,/api/matches/demo --connections 50 --seconds 60
 *
 * Use API paths. The site root (/) only answers when the built website is served, so a run against it measures
 * error pages. Node 22 or later, no dependencies.
 * Exit code 0 when every check passes; 1 otherwise.
 */

const args = parseArgs(process.argv.slice(2));
const base = args.base?.replace(/\/$/, '');
const PATHS = (args.paths ?? '/api/home').split(',').map((path) => path.trim()).filter(Boolean);
const CONNECTIONS = Number(args.connections ?? 50);
const SECONDS = Number(args.seconds ?? 60);
const P99_LIMIT_MS = Number(args.p99 ?? 1000);
const TIMEOUT_MS = 10_000;

if (!base) {
  console.error('Usage: node tools/http-load.mjs <base-url> [--paths /api/home,...] [--connections 50] [--seconds 60] [--p99 1000]');
  process.exit(2);
}

function parseArgs(list) {
  const out = { base: list.find((item) => !item.startsWith('--')) };
  for (let i = 0; i < list.length; i++) {
    if (list[i].startsWith('--')) out[list[i].slice(2)] = list[i + 1];
  }
  return out;
}

const results = [];
const statusCounts = new Map();

async function worker(id, deadline) {
  let turn = id;
  while (Date.now() < deadline) {
    const path = PATHS[turn % PATHS.length];
    turn++;
    const started = performance.now();
    let status;
    try {
      const response = await fetch(base + path, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      await response.arrayBuffer();
      status = response.status;
    } catch {
      status = 'network-error';
    }
    results.push(performance.now() - started);
    statusCounts.set(String(status), (statusCounts.get(String(status)) ?? 0) + 1);
  }
}

function percentile(sorted, p) {
  if (sorted.length === 0) return Number.NaN;
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

const started = Date.now();
const deadline = started + SECONDS * 1000;
console.log(`Running ${SECONDS}s, ${CONNECTIONS} connections, against ${base} on ${PATHS.join(', ')}`);
await Promise.all(Array.from({ length: CONNECTIONS }, (_, id) => worker(id, deadline)));
const elapsed = (Date.now() - started) / 1000;

const sorted = [...results].sort((a, b) => a - b);
const total = results.length;
const notOk = [...statusCounts.entries()].filter(([status]) => !/^2\d\d$/.test(status)).reduce((sum, [, count]) => sum + count, 0);
const p99 = percentile(sorted, 99);

console.log(`\n${total} requests in ${elapsed.toFixed(1)}s (${(total / elapsed).toFixed(0)} req/s)`);
console.log(`Status codes: ${[...statusCounts.entries()].map(([status, count]) => `${status}×${count}`).join('  ')}`);
console.log(`Latency ms: p50 ${percentile(sorted, 50).toFixed(0)}  p97.5 ${percentile(sorted, 97.5).toFixed(0)}  p99 ${p99.toFixed(0)}  max ${Math.max(...sorted).toFixed(0)}`);

let ok = true;
if (total === 0) { ok = false; console.log('FAIL  no requests completed'); }
if (notOk > 0) { ok = false; console.log(`FAIL  ${notOk} request(s) were not 2xx; the run measured errors, not the API`); }
if (!(p99 <= P99_LIMIT_MS)) { ok = false; console.log(`FAIL  p99 ${p99.toFixed(0)} ms is over the ${P99_LIMIT_MS} ms limit`); }
if (ok) console.log(`PASS  every request was 2xx and p99 is within ${P99_LIMIT_MS} ms`);
process.exit(ok ? 0 : 1);
