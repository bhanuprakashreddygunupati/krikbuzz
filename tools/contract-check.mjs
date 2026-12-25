#!/usr/bin/env node
/**
 * Static contract check: every /api path the web client calls must be served by the backend.
 *
 * It reads the Spring mappings (class-level @RequestMapping plus each method mapping) and the /api string literals
 * in frontend/src (ignoring tests). Path variables are compared by position, so {matchId} matches ${id}.
 * This catches a renamed or removed endpoint before it reaches the browser. It does not check request or response
 * bodies; those still need the backend tests.
 *
 *   node tools/contract-check.mjs
 * Exit code 0 when every client path is served; 1 otherwise.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const BACKEND = join(ROOT, 'backend/src/main/java');
const FRONTEND = join(ROOT, 'frontend/src');

function walk(dir, keep) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path, keep);
    return keep(path) ? [path] : [];
  });
}

const METHOD_MAPPING = /@(Get|Post|Put|Patch|Delete)?Mapping\s*(?:\(\s*(?:value\s*=\s*|path\s*=\s*)?"([^"]*)"\s*\))?/g;
const CLASS_MAPPING = /@RequestMapping\s*\(\s*(?:value\s*=\s*|path\s*=\s*)?"([^"]*)"/;

function backendPaths() {
  const served = [];
  for (const file of walk(BACKEND, (p) => p.endsWith('.java'))) {
    const source = readFileSync(file, 'utf8');
    // Some controllers put the whole path on each method, so a missing class-level mapping means an empty base.
    const base = CLASS_MAPPING.exec(source)?.[1] ?? '';
    const classStart = source.indexOf('class ');
    for (const match of source.slice(classStart).matchAll(METHOD_MAPPING)) {
      served.push(joinPath(base, match[2] ?? ''));
    }
  }
  return served.filter((path) => path.startsWith('/api'));
}

const joinPath = (...parts) => ('/' + parts.join('/')).replace(/\/+/g, '/').replace(/\/$/, '') || '/';

function clientPaths() {
  const used = new Map();
  const literal = /(['"`])(\/api\/[^'"`\n]*)\1/g;
  for (const file of walk(FRONTEND, (p) => /\.(ts|tsx)$/.test(p) && !/\.test\.(ts|tsx)$/.test(p))) {
    // The client builds match paths with two helpers; expand them so the paths they produce are checked too.
    const source = readFileSync(file, 'utf8')
      .replace(/\$\{match\([^)]*\)\}/g, '/api/matches/{id}')
      .replace(/\$\{recordsPath\([^)]*\)\}/g, '/api/matches/{id}/records');
    for (const match of source.matchAll(literal)) {
      const path = match[2].split('?')[0];
      if (!used.has(path)) used.set(path, relative(ROOT, file));
    }
    // Paths built from a helper: match(id) -> `/api/matches/${encodeURIComponent(id)}`, already caught above.
  }
  return used;
}

/** Turns a path into segments, with every variable (Spring {x}, template ${x}) reduced to '*'. */
const segments = (path) => path.split('/').filter(Boolean).map((part) => (part.startsWith('{') || part.startsWith('${') ? '*' : part));

function matches(clientPath, serverPath) {
  const a = segments(clientPath);
  const b = segments(serverPath);
  return a.length === b.length && a.every((segment, i) => segment === '*' || b[i] === '*' || segment === b[i]);
}

const served = backendPaths();
const used = clientPaths();
let failures = 0;
console.log(`Backend serves ${served.length} /api mappings; web client uses ${used.size} /api paths.\n`);
for (const [path, file] of [...used.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const ok = served.some((server) => matches(path, server));
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${path}   (${file})`);
}
console.log(failures === 0 ? '\nEvery client path is served by the backend.' : `\n${failures} client path(s) have no matching backend mapping.`);
process.exit(failures === 0 ? 0 : 1);
