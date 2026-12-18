// Local simulation for the SEC-NOTIF-DAILY candidate; no network or Supabase access.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const candidate = path.resolve(__dirname, '../../supabase/functions/mantenimiento-programado/index.ts');
const source = fs.readFileSync(candidate, 'utf8');
assert.equal((source.match(/admin\.rpc\(/g) || []).length, 2);
assert.equal((source.match(/fetch\s*\(/g) || []).length, 0);
assert.match(source, /ok \? 200 : 500/);

let script = source.replace(/^import .*?;\r?\n/m, 'const createClient = globalThis.__createClient;\n')
  .replace('function json(data: unknown, status = 200)', 'function json(data, status = 200)')
  .replace('(error as Error)', 'error');

async function runCase(name, {env = {}, header = 'correct', results = [], expectedStatus, expectedOk, expectedRpcCount}) {
  let handler;
  let rpcCount = 0;
  let fetchCount = 0;
  const values = {SUPABASE_URL:'https://test.invalid',SUPABASE_SERVICE_ROLE_KEY:'fake-test-key',CRON_SECRET:'correct', ...env};
  const context = {
    Response, Request, JSON, console: {error(){}},
    __createClient: () => ({rpc: async () => {const result = results[rpcCount] || {data:0,error:null}; rpcCount++; return result;}}),
    Deno: {env: {get: (k) => values[k]}, serve: (fn) => {handler = fn;}},
    fetch: async () => {fetchCount++; throw new Error('Forbidden secondary SMTP invocation');},
  };
  vm.runInNewContext(script, context, {filename: candidate});
  const response = await handler(new Request('https://test.invalid/functions/v1/mantenimiento-programado', {method:'POST',headers:{'x-cron-secret':header}}));
  const body = await response.json();
  assert.equal(response.status, expectedStatus, `${name}: status`);
  if (expectedOk !== undefined) assert.equal(body.ok, expectedOk, `${name}: ok`);
  assert.equal(rpcCount, expectedRpcCount, `${name}: rpc calls`);
  assert.equal(fetchCount, 0, `${name}: no SMTP call`);
  console.log('PASS', name);
}

(async () => {
  await runCase('two RPCs success, no SMTP', {expectedStatus:200, expectedOk:true, expectedRpcCount:2});
  await runCase('preparation RPC error yields HTTP 500', {results:[{data:null,error:{message:'failure'}},{data:1,error:null}],expectedStatus:500,expectedOk:false,expectedRpcCount:2});
  await runCase('majority RPC error yields HTTP 500', {results:[{data:1,error:null},{data:null,error:{message:'failure'}}],expectedStatus:500,expectedOk:false,expectedRpcCount:2});
  await runCase('invalid cron secret denied', {header:'wrong',expectedStatus:401,expectedRpcCount:0});
  await runCase('missing secret fails closed', {env:{CRON_SECRET:undefined},expectedStatus:500,expectedRpcCount:0});
  console.log('5/5 simulated tests PASS');
})().catch(err => {console.error(err); process.exitCode = 1;});
