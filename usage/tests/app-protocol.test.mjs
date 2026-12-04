import assert from 'node:assert/strict';
import { validAppReport } from '../src/app-protocol.js';

const good = () => ({
  schema: 1, report: 'a'.repeat(32), version: '0.7.15', os: 'linux', running: 1, launched: true,
  actions: { started: 2, failed: 1, opened: 3, downloaded: 1 },
});

const clean = validAppReport(good());
assert.deepEqual(clean, {
  report: 'a'.repeat(32), version: '0.7.15', os: 'linux', running: 1, launched: 1,
  started: 2, failed: 1, opened: 3, downloaded: 1,
});
const empty = good(); empty.actions = {};
assert.deepEqual(validAppReport(empty), { report: 'a'.repeat(32), version: '0.7.15', os: 'linux', running: 1, launched: 1, started: 0, failed: 0, opened: 0, downloaded: 0 });

const invalid = (change) => {
  const body = good(); change(body);
  assert.equal(validAppReport(body), null, JSON.stringify(body));
};
for (const field of ['id', 'install_id', 'product', 'hardware', 'hw', 'model', 'agent', 'folder', 'prompt', 'tokens', 'hostname', 'tailscale', 'timestamp']) invalid((b) => { b[field] = 'not allowed'; });
for (const key of ['schema', 'report', 'version', 'os', 'running', 'launched', 'actions']) invalid((b) => { delete b[key]; });
for (const os of ['darwin', 'linux', 'win32']) { const b = good(); b.os = os; assert.equal(validAppReport(b)?.os, os); }
for (const os of ['macOS', 'Linux', 'ios', 'freebsd', 'localhost', '', 1]) invalid((b) => { b.os = os; });
for (const value of [null, true, -1, 1.5, 65, 1000001, '1', undefined, {}, []]) invalid((b) => { b.running = value; });
for (const value of ['x'.repeat(32), 'a'.repeat(31), 'a'.repeat(33), 123, null]) invalid((b) => { b.report = value; });
for (const value of ['main', '1.2', 'v1.2.3', '1.2.3-beta', 123, null]) invalid((b) => { b.version = value; });
invalid((b) => { b.actions.model = 1; });
invalid((b) => { b.actions.started = -1; });
invalid((b) => { b.actions.started = 1000001; });
invalid((b) => { b.actions = null; });
invalid((b) => { b.actions = []; });
assert.equal(validAppReport(null), null);
assert.equal(validAppReport([]), null);
assert.equal(validAppReport('x'), null);

console.log('anonymous app report protocol checks passed');
