'use strict';
// Guardrails deliberately independent of the application's fallback to DEMO.
const TEST_SUPABASE_ORIGIN = 'https://eenzhtnwnimpqurjpaok.supabase.co';
function guardTarget(){
  const raw=process.env.E2E_BASE_URL || 'http://127.0.0.1:8787';
  let u; try{u=new URL(raw)}catch{throw Error('E2E_BASE_URL invalida')}
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash)throw Error('URL E2E_BASE_URL invalida');
  const allow=(process.env.E2E_ALLOWED_HOSTS||'127.0.0.1,localhost').split(',').map(s=>s.trim().toLowerCase());
  if(!allow.includes(u.hostname.toLowerCase()))throw Error('BLOQUEADO: host no autorizado: '+u.hostname);
  // Public GitHub Pages root points to DEMO; any hosted preview must be explicitly permitted.
  const local=['localhost','127.0.0.1','::1'].includes(u.hostname.toLowerCase());
  if(!local && !/^\/(develop|test)(\/|$)/.test(u.pathname))throw Error('BLOQUEADO: entorno externo debe usar /develop/ o /test/');
  if(!local && process.env.E2E_ALLOW_HOSTED_TEST!=='YES_TEST_ONLY')throw Error('BLOQUEADO: activa expresamente E2E_ALLOW_HOSTED_TEST=YES_TEST_ONLY');
  if(/\/demo(?:\/|$)/i.test(u.pathname))throw Error('BLOQUEADO: ruta DEMO');
  return u.origin+u.pathname.replace(/\/$/,'');
}
function configuredPaths(){return [...new Set((process.env.E2E_PATHS||'/').split(',').map(s=>s.trim()).filter(Boolean).map(s=>{if(!s.startsWith('/')||s.startsWith('//')||/\b(?:demo|logout|remove|delete)\b/i.test(s))throw Error('Ruta insegura: '+s);return s}))]}
function allowWrites(){return process.env.E2E_ENABLE_WRITES==='YES_TEST_ONLY' && process.env.E2E_TEST_PASSWORD?.length>=10 && process.env.E2E_WRITE_CONFIRM==='SOLO_TEST_SINTETICO';}
module.exports={guardTarget,configuredPaths,allowWrites,TEST_SUPABASE_ORIGIN};
