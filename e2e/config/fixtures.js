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
            const safeRpc=new Set(['mis_capacidades','identidad_jugadores_asignados','obtener_historico_entrenador','participacion_autorizada_v1','plantilla_alineabilidad_v1','perf01a_rrmm_aptitud_jugador_v1','seguimiento_plantilla_v1','seguimiento_jugador_v1','obtener_historial_administrativo_jugador_v1']);
            const rpc=decodeURIComponent(pathname.split('/').pop());
            if(rpc==='registrar_telemetria_sesion')return route.abort('blockedbyclient');
            const permittedCoachWrite=
              allowWrites() &&
              process.env.YEB_COACH_PLAYER_PERSISTENT==='YES_TEST_S_RESET_APPROVED' &&
              /^YEB-CP-0[34]\b/.test(testInfo.title) &&
              ['guardar_posiciones_seguimiento_v1','anadir_nota_seguimiento_v1'].includes(rpc) &&
              /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(process.env.YEB_CP_TEST_S_PLAYER_ID||'') &&
              (()=>{try{const body=req.postDataJSON();return body?.p_jugador_id===process.env.YEB_CP_TEST_S_PLAYER_ID;}catch{return false}})();
            // Negative ACL probe: a non-existent UUID cannot name a real player;
            // backend must reject it with 42501, otherwise the test fails.
            const permittedNegativeAcl=rpc==='anadir_nota_seguimiento_v1' &&
              /^YEB-CP-02\b/.test(testInfo.title) &&
              (()=>{try{return req.postDataJSON()?.p_jugador_id==='00000000-0000-4000-8000-000000000001';}catch{return false}})();
            unsafe=!safeRpc.has(rpc)&&!permittedCoachWrite&&!permittedNegativeAcl;
          }else{
            // Supabase's createSignedUrl is a read operation transported as POST.
            // Allow ONLY sign of the private federative bucket; DB storage RLS
            // restricts it further to the coach's current validated portrait.
            const allowedPhotoSign=method==='POST'&&
              /^\/storage\/v1\/object\/sign\/documentacion-federativa\/[^/]+/.test(pathname);
            unsafe=!['GET','HEAD','OPTIONS'].includes(method)&&!allowedPhotoSign;
          }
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
