'use strict';
const base=require('@playwright/test');
const {TEST_SUPABASE_ORIGIN,guardTarget,allowWrites}=require('./target');
const target=guardTarget();
const test=base.test.extend({
  page:async({page,context},use,testInfo)=>{
    const blocked=[];
    await context.addInitScript(()=>{window.YEBENES_ENVIRONMENT='test';});
    // Fail closed on any attempt to call DEMO or another Supabase project.
    await context.route('**/*',async route=>{
      const req=route.request(), url=req.url(); let u;
      try{u=new URL(url)}catch{return route.continue()}
      if(u.hostname.endsWith('.supabase.co')&&u.origin!==TEST_SUPABASE_ORIGIN){
        blocked.push('Supabase no TEST: '+u.origin);return route.abort('blockedbyclient');
      }
      if(u.origin===TEST_SUPABASE_ORIGIN){
        const method=req.method().toUpperCase(), pathname=u.pathname;
        if(/^\/(?:rest\/v1\/|storage\/v1\/object\/|functions\/v1\/)/.test(pathname)){
          let unsafe=false;
          if(/^\/rest\/v1\/rpc\//.test(pathname)){
            const safeRpc=new Set(['mis_capacidades','identidad_jugadores_asignados','obtener_historico_entrenador','participacion_autorizada_v1','perf01a_rrmm_aptitud_jugador_v1']);
            const rpc=decodeURIComponent(pathname.split('/').pop());
            if(rpc==='registrar_telemetria_sesion')return route.abort('blockedbyclient');
            unsafe=!safeRpc.has(rpc);
          }else unsafe=!['GET','HEAD','OPTIONS'].includes(method);
          const authorizedPhonePatch=allowWrites() && /@write/.test(testInfo.title) && method==='PATCH' && pathname==='/rest/v1/personas';
          if(unsafe&&!authorizedPhonePatch){
            blocked.push('Mutacion bloqueada en modo lectura: '+method+' '+pathname);
            return route.abort('blockedbyclient');
          }
        }
      }
      return route.continue();
    });
    await use(page);
    if(blocked.length){
      await testInfo.attach('guardia-TEST',{body:blocked.join('\n'),contentType:'text/plain'});
      throw Error('Se bloquearon operaciones inseguras: '+blocked.join(' ; ').slice(0,800));
    }
  }
});
module.exports={test,expect:base.expect};
