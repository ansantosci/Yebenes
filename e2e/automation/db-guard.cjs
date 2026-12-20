'use strict';
const TEST_PROJECT_REF='eenzhtnwnimpqurjpaok';
function assertDbTarget(raw){
  const u=new URL(raw);
  if(!['postgresql:','postgres:'].includes(u.protocol))throw Error('Se requiere PostgreSQL');
  if(u.searchParams.has('options'))throw Error('Parametro DB options prohibido');
  const host=u.hostname.toLowerCase(),username=decodeURIComponent(u.username).toLowerCase();
  const dbRole=username.split('.')[0];
  if(['postgres','service_role','supabase_admin','authenticator'].includes(dbRole))throw Error('BLOQUEADO: no usar cuentas privilegiadas; cree un rol dedicado de lectura');
  const direct=host===`db.${TEST_PROJECT_REF}.supabase.co`;
  const pooler=host.endsWith('.pooler.supabase.com') && username.endsWith(`.${TEST_PROJECT_REF}`);
  if(!direct&&!pooler)throw Error('BLOQUEADO: host o usuario de BBDD no es Supabase TEST');
  if(!u.password)throw Error('Credencial DB ausente');
  return true;
}
module.exports={assertDbTarget,TEST_PROJECT_REF};
