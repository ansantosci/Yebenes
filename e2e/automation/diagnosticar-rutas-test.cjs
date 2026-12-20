'use strict';
// One-off, read-only connectivity comparison. No SQL writes, no secrets in output.
const {Client}=require('pg');
const fs=require('node:fs');
const path=require('node:path');
const tls=require('node:tls');
const {isIP}=require('node:net');
function emit(key,value){console.log(`${key}=${value}`)}
function classify(e){const c=String(e?.code||'');const m=String(e?.message||'').toLowerCase();if(c==='28P01'||m.includes('password authentication failed'))return 'AUTH_REJECTED';if(c==='28000'||m.includes('tenant or user not found'))return 'POOLER_IDENTITY_REJECTED';if(m.includes('certificate')||m.includes('self-signed')||m.includes('unable to verify'))return 'TLS_TRUST_FAILURE';if(c==='ENETUNREACH'||c==='EHOSTUNREACH')return 'NETWORK_UNREACHABLE';if(c==='ETIMEDOUT'||c==='ECONNREFUSED')return 'NETWORK_TIMEOUT_OR_REFUSED';if(c==='ENOTFOUND'||c==='EAI_AGAIN')return 'DNS_FAILURE';if(c==='42501')return 'INSUFFICIENT_PRIVILEGE';return 'OTHER_'+(c.match(/^[A-Z0-9]{2,8}$/)?.[0]||'UNKNOWN')}
function parse(raw){try{const u=new URL(raw);if(!['postgres:','postgresql:'].includes(u.protocol)||!u.hostname||!u.username||!u.password) return null;return u}catch{return null}}
async function probe(label,raw,ref,expectAudit){
 if(!raw){emit(label,'NOT_CONFIGURED');return}
 const u=parse(raw);if(!u){emit(label,'INVALID_URL');return}
 const host=u.hostname.toLowerCase();const username=decodeURIComponent(u.username);
 const pooler=host.endsWith('.pooler.supabase.com');
 const direct=host.startsWith('db.')&&host.endsWith('.supabase.co');
 if(!pooler&&!direct){emit(label,'BLOCKED_UNKNOWN_HOST');return}
 if(ref){const match=pooler?username.endsWith('.'+ref):host==='db.'+ref+'.supabase.co';if(!match){emit(label,'BLOCKED_PROJECT_MISMATCH');return}}
 if(expectAudit && (!pooler||username.split('.')[0]!=='yebenes_audit_reader')){emit(label,'BLOCKED_AUDIT_ROLE');return}
 if(!expectAudit && username.split('.')[0]!=='postgres'){emit(label,'BLOCKED_UNEXPECTED_EXISTING_ROLE');return}
 for(const k of ['sslmode','sslrootcert','sslcert','sslkey'])u.searchParams.delete(k);
 const caPath=path.join(__dirname,'certs','prod-ca-2021.crt');
 const ca=[...tls.rootCertificates];if(fs.existsSync(caPath))ca.push(fs.readFileSync(caPath,'utf8'));
 const client=new Client({connectionString:u.toString(),ssl:{rejectUnauthorized:true,servername:host,ca},connectionTimeoutMillis:10000,options:'-c default_transaction_read_only=on -c statement_timeout=6000',application_name:'yebenes_test_connectivity_compare'});
 try{await client.connect();await client.query('BEGIN READ ONLY');const r=await client.query("SELECT current_user AS who, current_setting('transaction_read_only') AS ro");await client.query('ROLLBACK');if(r.rows[0]?.ro!=='on'||(expectAudit&&r.rows[0]?.who!=='yebenes_audit_reader')){emit(label,'IDENTITY_OR_READONLY_MISMATCH');return}emit(label,'CONNECTED_READ_ONLY');}
 catch(e){emit(label,classify(e))}finally{try{await client.end()}catch{}}
}
(async()=>{
 const ref=process.env.SUPABASE_TEST_PROJECT_REF||'';
 if(!/^[a-z0-9]{12,30}$/.test(ref)){emit('DIAG','MISSING_TEST_PROJECT_REF');process.exitCode=2;return}
 await probe('AUDIT_POOLER',process.env.YEB_TEST_READONLY_DATABASE_URL,ref,true);
 await probe('EXISTING_TEST_DB',process.env.SUPABASE_TEST_DB_URL,ref,false);
 emit('DIAG','COMPLETED_NO_WRITES');
})().catch(()=>{emit('DIAG','INTERNAL_ERROR');process.exitCode=2});
