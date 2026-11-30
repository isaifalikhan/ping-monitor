// Endpoint (PC) load test: N simulated PCs enroll and report a realistic inventory over the real HTTPS route.
// Source addresses: every local IPv4 address plus ::1 (Windows binds only configured addresses). The server allows
// 6 reports per minute per source address, so pcs / cycleMinutes must stay below 6 x sources.
// usage: node endpoint-load.mjs <baseUrl> <adminPassword> <pcs> <cycles> <cycleMinutes> <out.json>
// One "cycle" = every PC reports once, spread evenly over cycleMinutes (the script's real interval is 30 min).
import https from 'node:https';
import zlib from 'node:zlib';
import fs from 'node:fs';
import os from 'node:os';
import { Client } from './client.mjs';

const [base, adminPw, pcsArg = '300', cyclesArg = '3', cycleMinArg = '10', outFile] = process.argv.slice(2);
const PCS = +pcsArg, CYCLES = +cyclesArg, CYCLE_MS = +cycleMinArg * 60000;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const run = Math.random().toString(36).slice(2, 7);

const admin = new Client(base);
const login = await admin.login('admin', adminPw);
if (login.status !== 200) throw new Error('admin login ' + login.status);
const key = (await admin.get('/api/endpoints/deployment')).json.enrollmentKey;

// A realistic PC: ~150 processes, ~180 services, ~140 programs, ~60 updates, ~2,000 files.
function inventory(i, cycle) {
  const name = `LOAD-PC-${run}-${String(i).padStart(4, '0')}`.toUpperCase();
  const files = [];
  for (let f = 0; f < 2000; f++) {
    const folder = ['Desktop', 'Downloads', 'Documents'][f % 3];
    files.push({ path: `C:\\Users\\user${i}\\${folder}\\doc-${f}.${['pdf', 'docx', 'xlsx', 'png'][f % 4]}`, user: `user${i}`, folder, size: 10000 + f * 37,
      modifiedUtc: '2026-11-01T08:00:00Z', createdUtc: '2026-10-01T08:00:00Z', sha256: (f.toString(16).padStart(8, '0') + i.toString(16).padStart(8, '0')).repeat(4) });
  }
  // Each cycle a few files change, one program is added: the diff and change history do real work.
  for (let c = 0; c < cycle; c++) files.push({ path: `C:\\Users\\user${i}\\Downloads\\new-${c}.zip`, user: `user${i}`, folder: 'Downloads', size: 5000, modifiedUtc: new Date().toISOString(), sha256: 'c'.repeat(64) });
  return {
    schema: 1, scriptVersion: '1.3.0', collectedUtc: new Date().toISOString(), durationSec: 41,
    system: { computerName: name, domain: 'load.local', partOfDomain: true, manufacturer: 'Dell Inc.', model: 'OptiPlex 7090', serialNumber: 'SN' + i },
    processes: Array.from({ length: 150 }, (_, p) => ({ pid: 1000 + p, name: `proc${p % 60}.exe`, path: `C:\\Program Files\\App${p % 60}\\proc${p % 60}.exe`, user: 'user' + i, commandLine: `"C:\\Program Files\\App${p % 60}\\proc${p % 60}.exe" --flag ${p}` })),
    services: Array.from({ length: 180 }, (_, s) => ({ name: 'svc' + s, displayName: 'Service ' + s, state: s % 3 ? 'Running' : 'Stopped', startMode: 'Auto' })),
    software: Array.from({ length: 140 + cycle }, (_, s) => ({ name: 'Program ' + s, version: '1.' + s, publisher: 'Vendor ' + (s % 20) })),
    hotfixes: Array.from({ length: 60 }, (_, h) => ({ id: 'KB50' + String(h).padStart(5, '0'), installedOn: '2026-10-15T00:00:00Z' })),
    filesCollected: true, files,
  };
}

const SOURCES = [...Object.values(os.networkInterfaces()).flat().filter(a => a.family === 'IPv4').map(a => a.address), '::1'];
const port = new URL(base).port;
console.log(`sources: ${SOURCES.join(', ')} (at most ${6 * SOURCES.length} reports/min); load ${(PCS / (CYCLE_MS / 60000)).toFixed(1)} reports/min`);
const tokens = new Map();
const results = { pcs: PCS, cycles: CYCLES, cycleMinutes: CYCLE_MS / 60000, reports: 0, ok: 0, refused: {}, latenciesMs: [], bytesSent: 0, startedUtc: new Date().toISOString() };

function post(i, body) {
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(body)));
  results.bytesSent += gz.length;
  const headers = { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', 'X-NetWatch-Request': '1', 'X-HitSiem-Machine': `load-${run}-${String(i).padStart(6, '0')}`, 'Content-Length': gz.length };
  if (tokens.has(i)) headers['X-HitSiem-Token'] = tokens.get(i); else headers['X-HitSiem-Key'] = key;
  const localAddress = SOURCES[i % SOURCES.length];
  return new Promise(resolve => {
    const t = Date.now();
    const r = https.request({ host: localAddress, port, path: '/api/endpoints/report', family: localAddress.includes(':') ? 6 : 4, method: 'POST', headers, localAddress, rejectUnauthorized: false, agent: false, timeout: 120000 }, res => {
      const chunks = []; res.on('data', c => chunks.push(c));
      res.on('end', () => { const text = Buffer.concat(chunks).toString(); let j; try { j = JSON.parse(text); } catch { } resolve({ status: res.statusCode, ms: Date.now() - t, json: j, text }); });
    });
    r.on('error', e => resolve({ status: 'error', ms: Date.now() - t, text: e.message }));
    r.on('timeout', () => r.destroy(new Error('timeout')));
    r.end(gz);
  });
}

for (let cycle = 0; cycle < CYCLES; cycle++) {
  const start = Date.now();
  const inflight = [];
  for (let i = 0; i < PCS; i++) {
    const due = start + Math.floor((i / PCS) * CYCLE_MS);
    if (due > Date.now()) await sleep(due - Date.now());
    inflight.push(post(i, inventory(i, cycle)).then(r => {
      results.reports++;
      if (r.status === 200) { results.ok++; results.latenciesMs.push(r.ms); if (r.json?.token) tokens.set(i, r.json.token); }
      else { const k = String(r.status); results.refused[k] = (results.refused[k] ?? 0) + 1; if ((results.refused[k]) <= 3) console.log(`PC ${i}: ${r.status} ${String(r.text).slice(0, 160)}`); }
    }));
  }
  await Promise.all(inflight);
  const lat = [...results.latenciesMs].sort((a, b) => a - b);
  const pct = p => lat[Math.min(lat.length - 1, Math.floor(p * lat.length))] ?? 0;
  console.log(`cycle ${cycle + 1}/${CYCLES}: ${results.ok}/${results.reports} ok, refused ${JSON.stringify(results.refused)}, latency p50 ${pct(0.5)} ms, p95 ${pct(0.95)} ms, max ${lat.at(-1) ?? 0} ms`);
  const rest = start + CYCLE_MS - Date.now();
  if (cycle < CYCLES - 1 && rest > 0) await sleep(rest);
}

// The per-IP limit: 8 reports in one minute from one address (e.g. PCs behind one NAT or proxy).
await sleep(61000);
const nat = [];
for (let k = 0; k < 8; k++) {
  const i = 900000 + k;
  const r = await new Promise(resolve => {
    const gz = zlib.gzipSync(Buffer.from(JSON.stringify(inventory(i, 0))));
    const req = https.request({ host: '127.0.0.1', port, path: '/api/endpoints/report', method: 'POST', localAddress: '127.0.0.1', rejectUnauthorized: false, agent: false,
      headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', 'X-NetWatch-Request': '1', 'X-HitSiem-Machine': `nat-${run}-${k}-000000`, 'X-HitSiem-Key': key, 'Content-Length': gz.length } }, res => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.on('error', () => resolve('error')); req.end(gz);
  });
  nat.push(r);
}
results.natStatuses = nat;
console.log('one source address, 8 reports in a minute:', nat.join(','));

const lat = [...results.latenciesMs].sort((a, b) => a - b);
results.latency = { p50: lat[Math.floor(0.5 * lat.length)] ?? 0, p95: lat[Math.floor(0.95 * lat.length)] ?? 0, max: lat.at(-1) ?? 0 };
delete results.latenciesMs;
results.endedUtc = new Date().toISOString();
if (outFile) fs.writeFileSync(outFile, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ ok: results.ok, reports: results.reports, refused: results.refused, latency: results.latency, mbSent: +(results.bytesSent / 1048576).toFixed(1) }));
