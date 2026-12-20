'use strict';
// Diagnostic only. Never print the URL, password, project reference or host.
const fs=require('node:fs');
const path=require('node:path');
const tls=require('node:tls');
const {Client}=require('pg');
const raw=process.env.YEB_TEST_READONLY_DATABASE_URL;
function report(kind,detail){console.log(`DIAGNOSTICO_DB=${kind}`);console.log(`DETALLE=${detail}`)}
function category(err){const code=String(err?.code||'');const msg=String(err?.message||'').toLowerCase();
 if(code==='28P01'||msg.includes('password authentication failed'))return ['AUTH_PASSWORD','El servidor rechazo la autenticacion. Revisar correspondencia de clave, codificacion URL y compatibilidad del usuario con Session Pooler.'];
 if(code==='28000'||msg.includes('tenant or user not found'))return ['AUTH_POOLER','El pooler no reconoce usuario/tenant. Comprobar la referencia del proyecto y soporte del rol en Supavisor.'];
 if(msg.includes('self-signed')||msg.includes('certificate')||msg.includes('unable to verify'))return ['TLS_CERT','Fallo de confianza TLS; no desactivar la verificacion.'];
 if(code==='42501'||msg.includes('permission denied'))return ['ACL','Conexion autenticada, pero sin permisos para la consulta.'];
 if(code==='ENOTFOUND'||code==='EAI_AGAIN')return ['DNS','No se resuelve el host de conexion.'];
 if(code==='ETIMEDOUT'||code==='ECONNREFUSED')return ['NETWORK','No se alcanza el endpoint.'];
 return ['OTHER',`Error de conexion no clasificado (codigo ${/^[A-Z0-9]{2,8}$/.test(code)?code:'no disponible'}).`];}
async function main(){
 if(!raw){report('NO_CONFIGURADO','Falta el secreto YEB_TEST_READONLY_DATABASE_URL.');return}
 let u;
 try{u=new URL(raw)}catch{report('URL_INVALIDA','La cadena no se puede interpretar como URL PostgreSQL.');process.exitCode=1;return}
 if(!['postgresql:','postgres:'].includes(u.protocol)||!u.hostname||!u.username||!u.password){report('URL_INVALIDA','Falta protocolo, host, usuario o clave.');process.exitCode=1;return}
 const role=decodeURIComponent(u.username).split('.')[0];
 if(role!=='yebenes_audit_reader'){report('ROL_INESPERADO','El usuario de conexion no es el rol de auditoria.');process.exitCode=1;return}
 if(!u.hostname.endsWith('.pooler.supabase.com')||u.port!=='5432'){
  report('ENDPOINT_INESPERADO','Se esperaba Session Pooler Supabase en puerto 5432.');process.exitCode=1;return}
 const decoded=decodeURIComponent(u.password);
 if(/[\s@:/?#%]/.test(decoded))console.log('AVISO_URL=La clave contiene caracteres reservados; confirmar que estan codificados como porcentaje en el secreto.');
 const certPath=path.join(__dirname,'certs','prod-ca-2021.crt');
 if(!fs.existsSync(certPath)){report('CA_AUSENTE','Falta el certificado de TEST incluido en V0.6.2.');process.exitCode=1;return}
 // Remove URL SSL params so they cannot override explicit strict TLS settings.
 for(const k of ['sslmode','sslrootcert','sslcert','sslkey'])u.searchParams.delete(k);
 const client=new Client({connectionString:u.toString(),ssl:{rejectUnauthorized:true,servername:u.hostname,ca:[...tls.rootCertificates,fs.readFileSync(certPath,'utf8')]},connectionTimeoutMillis:12000,options:'-c default_transaction_read_only=on -c statement_timeout=8000',application_name:'yebenes_connection_diagnostic'});
 try{
  await client.connect();
  await client.query('BEGIN READ ONLY');
  const r=await client.query("SELECT current_user AS role_name, current_setting('transaction_read_only') AS ro");
  await client.query('ROLLBACK');
  if(r.rows[0]?.role_name!==role||r.rows[0]?.ro!=='on'){report('IDENTIDAD_INESPERADA','Conexion lograda pero identidad o modo de lectura no coinciden.');process.exitCode=1;return}
  report('OK','Conexion TLS, autenticacion y transaccion READ ONLY verificadas.');
 }catch(e){const [k,d]=category(e);report(k,d);process.exitCode=1}
 finally{try{await client.end()}catch{}}
}
main().catch(()=>{report('ERROR_INTERNO','Fallo no clasificado en el diagnostico.');process.exitCode=1});
