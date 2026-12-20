const {test}=require('node:test');const assert=require('node:assert/strict');
const {assertDbTarget,TEST_PROJECT_REF}=require('./db-guard.cjs');
test('acepta conexion directa exclusivamente al proyecto TEST',()=>{
 assert.equal(assertDbTarget(`postgresql://lectura:clave@db.${TEST_PROJECT_REF}.supabase.co:5432/postgres?sslmode=require`),true)
});
test('acepta pooler solo con usuario especifico de TEST',()=>{
 assert.equal(assertDbTarget(`postgresql://yebenes_audit_reader.${TEST_PROJECT_REF}:clave@aws-0-eu-west-1.pooler.supabase.com:6543/postgres`),true)
});
test('bloquea BBDD DEMO, localhost y project-ref falsificado',()=>{
 for(const value of [
 'postgresql://postgres:clave@db.ypyzochuqtetddffohpv.supabase.co/postgres',
 'postgresql://postgres:clave@localhost:5432/postgres',
 'postgresql://postgres.ypyzochuqtetddffohpv:clave@aws-0-eu-west-1.pooler.supabase.com/postgres',
 `postgresql://lectura:clave@db.${TEST_PROJECT_REF}.supabase.co.attacker.invalid/postgres`
 ])assert.throws(()=>assertDbTarget(value));
});
test('rechaza cuentas administrativas, clave ausente y options de sesion',()=>{
 assert.throws(()=>assertDbTarget(`postgresql://postgres:clave@db.${TEST_PROJECT_REF}.supabase.co:5432/postgres`));
 assert.throws(()=>assertDbTarget(`postgresql://lectura@db.${TEST_PROJECT_REF}.supabase.co:5432/postgres`));
 assert.throws(()=>assertDbTarget(`postgresql://lectura:clave@db.${TEST_PROJECT_REF}.supabase.co:5432/postgres?options=-c%20transaction_read_only%3Doff`));
});
