const {test,expect}=require('../config/fixtures');
const {available,loginAs,openView}=require('../config/auth');
const desktop=t=>t.skip(t.project.name!=='desktop','Un único perfil para contratos backend');
async function capabilities(page){
 return await page.evaluate(async()=>{
  const {data,error}=await sb.rpc('mis_capacidades');
  if(error)throw new Error(error.message);
  return (data||[]).map(x=>({role:x.rol_codigo,cap:x.capacidad_codigo}));
 });
}
test.describe('Permisos efectivos entregados por Supabase TEST',()=>{
 test.skip(!available('tutor'),'Sin credenciales TEST');
 test('YEB-SEC-01 @auth: Tutor recibe profile.read pero no capacidades de gestión',async({page},t)=>{
  desktop(t);await loginAs(page,'tutor');
  const caps=await capabilities(page);
  expect(caps.some(x=>x.role==='tutor'&&x.cap==='profile.read')).toBe(true);
  for(const name of ['people.manage','players.read_all','players.manage','equipment.manage','medical.manage'])expect(caps.some(x=>x.cap===name)).toBe(false);
 });
});
test.describe('Separación de funciones Club / Personas',()=>{
 test.skip(!available('club'),'Sin credenciales Club TEST');
 test('YEB-SEC-02 @auth: Club dispone de gestión deportiva sin people.manage',async({page},t)=>{
  desktop(t);await loginAs(page,'club');const caps=await capabilities(page);
  for(const name of ['players.read_all','structure.manage','equipment.manage'])expect(caps.some(x=>x.cap===name)).toBe(true);
  expect(caps.some(x=>x.cap==='people.manage')).toBe(false);
 });
});
test.describe('Multiperfil: los grants son acumulativos, no el menú',()=>{
 test.skip(!available('multi'),'Sin credenciales multi TEST');
 test('YEB-SEC-03 @auth: mis_capacidades entrega los tres perfiles de la misma identidad',async({page},t)=>{
  desktop(t);await loginAs(page,'multi','club');const caps=await capabilities(page);
  expect([...new Set(caps.map(x=>x.role))].sort()).toEqual(['club','entrenador','jugador']);
  expect(caps.some(x=>x.role==='club'&&x.cap==='players.read_all')).toBe(true);
  expect(caps.some(x=>x.role==='entrenador'&&x.cap==='players.read_assigned')).toBe(true);
 });
});
