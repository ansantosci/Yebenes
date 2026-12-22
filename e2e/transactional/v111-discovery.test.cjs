'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
test('V111 discovery retains read-only and fail-closed behavior',()=>{const s=read('v111-discovery.cjs');assert.match(s,/BEGIN READ ONLY/);assert.match(s,/certified:false/);assert.match(s,/ROLLBACK/);assert.doesNotMatch(s,/NODE_TLS_REJECT_UNAUTHORIZED|rejectUnauthorized:false/);});
test('V111 uses the proven TLS trust chain from live readiness',()=>{const a=read('v111-discovery.cjs'),b=read('live-readiness.cjs');for(const token of ["dbUrl.searchParams.delete('sslmode')","assertDbTarget(url)","../automation/certs/prod-ca-2021.crt","...tls.rootCertificates,supabaseCa","rejectUnauthorized:true","servername:dbUrl.hostname"]){assert.ok(a.includes(token),`missing in discovery: ${token}`);assert.ok(b.includes(token),`missing in readiness: ${token}`);}});
