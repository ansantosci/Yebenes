'use strict';
const {test,expect}=require('../config/fixtures');
const {available,loginAs,openView,switchRole}=require('../config/auth');

// Siempre diagnóstico: no genera resultados clínicos ni modifica Supabase.
// La ruta rápida solo se habilita mediante flag de memoria dentro de TEST.
test.describe('PERF-RRMM · paridad y latencia autenticadas en TEST',()=>{
  test.skip(!available('club'),'Sin credenciales Club TEST-ACCESS');
  test('YEB-RRM-01 @auth @rrmm: listado completo, estados, citas, historial y latencias legacy/fast',async({page},info)=>{
    info.skip(info.project.name!=='desktop','A/B RRMM solo desktop');
    test.setTimeout(180000);
    await loginAs(page,'club');
    await openView(page,'medicalView');
    const result=await page.evaluate(async()=>{
      const times={legacy:[],fast:[]},mismatches={};
      const record=(field)=>{mismatches[field]=(mismatches[field]||0)+1;};
      const normalize=r=>(r||[]).map(x=>[x.fecha_reconocimiento,x.fecha_valido_hasta,x.resultado].join('|')).sort();
      const snap=v=>({
        name:v.name,active:v.active,category:v.categoryName,team:v.teamName,
        state:remoteMedicalEvaluation(v).key,apt:v?remoteMedicalEvaluation(v).apto:null,
        history:normalize(v.medicals),
        appointment:v.appointment?{id:v.appointment.id,when:v.appointment.fecha_hora,place:v.appointment.lugar,status:v.appointment.estado}:null
      });
      // The first legacy read is the reference; alternate order to reduce warm-cache bias.
      let legacy=new Map(),fast=new Map(),detailMatches=null;
      try{
        window.YEBENES_RRMM_FAST_PREVIEW=false;
        let t=performance.now();await renderRemoteMedical({refresh:true});times.legacy.push(Math.round(performance.now()-t));
        legacy=new Map(remoteClubPlayers.filter(v=>v.active).map(v=>[v.id,snap(v)]));
        window.YEBENES_RRMM_FAST_PREVIEW=true;
        if(!canUseIndependentMedicalList())return {status:'PREVIEW_NOT_ALLOWED',times};
        t=performance.now();await renderRemoteMedical({refresh:true});times.fast.push(Math.round(performance.now()-t));
        const first=medicalListSnapshot;
        if(!first||first.key!==medicalListContextKey())return {status:'FAST_NO_SNAPSHOT',times};
        fast=new Map(first.rows.filter(v=>v.active).map(v=>[v.id,snap(v)]));
        if(legacy.size===0)record('empty_legacy');
        for(const [id,v] of legacy){
          const other=fast.get(id);
          if(!other){record('missing_in_fast');continue}
          for(const field of ['name','active','category','team','state','apt','history','appointment']){
            if(JSON.stringify(v[field])!==JSON.stringify(other[field]))record(field);
          }
        }
        for(const id of fast.keys())if(!legacy.has(id))record('extra_in_fast');
        // The modal loads full records only for the selected player, not for the club.
        const sample=first.rows.find(v=>v.active&&((v.medicals||[]).length||v.appointment));
        if(sample){
          const detailed=await fetchIndependentMedicalDetail(sample.id,sample);
          const baseline=remoteClubPlayers.find(v=>v.id===sample.id);
          const sortIds=rows=>(rows||[]).map(r=>r.id).sort();
          detailMatches=!!baseline&&JSON.stringify(sortIds(detailed.medicals))===JSON.stringify(sortIds(baseline.medicals))&&
            JSON.stringify(sortIds(detailed.appointments))===JSON.stringify(sortIds(baseline.appointments));
          if(!detailMatches)record('detail');
        }
        t=performance.now();await renderRemoteMedical({refresh:true});times.fast.push(Math.round(performance.now()-t));
        window.YEBENES_RRMM_FAST_PREVIEW=false;
        t=performance.now();await renderRemoteMedical({refresh:true});times.legacy.push(Math.round(performance.now()-t));
        return {status:'TEST_READ_ONLY',count_legacy:legacy.size,count_fast:fast.size,
          detail_compared:detailMatches!==null,detail_matches:detailMatches,times,mismatches};
      }finally{window.YEBENES_RRMM_FAST_PREVIEW=false}
    });
    await info.attach('rrmm-paridad-tiempos-test-sin-identificadores',{
      body:Buffer.from(JSON.stringify(result,null,2)),contentType:'application/json'
    });
    expect(result.status).toBe('TEST_READ_ONLY');
    expect(result.count_legacy).toBeGreaterThan(0);
    expect(result.count_fast).toBe(result.count_legacy);
    expect(result.mismatches).toEqual({});
    expect(result.times.fast).toHaveLength(2);
    expect(result.times.legacy).toHaveLength(2);
    const average=rows=>rows.reduce((sum,value)=>sum+value,0)/rows.length;
    // Release evidence: prove a meaningful speedup, not merely a different reader.
    expect(average(result.times.legacy)/Math.max(1,average(result.times.fast))).toBeGreaterThan(3);
  });
  test('YEB-RRM-02 @auth @rrmm: el flag no permite ruta rápida al entrenador',async({page},info)=>{
    info.skip(info.project.name!=='desktop','Permisos RRMM solo desktop');
    info.skip(!available('coach'),'Sin cuenta entrenador TEST');
    await loginAs(page,'coach');
    const permitted=await page.evaluate(()=>{
      window.YEBENES_RRMM_FAST_PREVIEW=true;
      const actual=canUseIndependentMedicalList();
      window.YEBENES_RRMM_FAST_PREVIEW=false;
      return actual;
    });
    expect(permitted).toBe(false);
  });
  test('YEB-RRM-03 @auth @rrmm: apertura de ficha, histórico y filtros sin escrituras',async({page},info)=>{
    info.skip(info.project.name!=='desktop','Interacción clínica solo desktop');
    test.setTimeout(120000);
    await loginAs(page,'club');
    await openView(page,'medicalView');
    const ready=await page.evaluate(async()=>{
      window.YEBENES_RRMM_FAST_PREVIEW=true;
      await renderRemoteMedical({refresh:true});
      return {allowed:canUseIndependentMedicalList(),count:medicalListSnapshot?.rows?.filter(x=>x.active).length||0};
    });
    expect(ready.allowed).toBe(true);
    expect(ready.count).toBeGreaterThan(0);
    await expect(page.locator('#medicalTable .medical-row').first()).toBeVisible();
    await page.locator('#medicalTable .medical-row').first().click();
    await expect(page.locator('#medicalModal')).toBeVisible({timeout:20000});
    await expect(page.locator('#medicalPlayerName')).not.toBeEmpty();
    await expect(page.locator('#medicalHistory')).toBeVisible();
    await page.locator('[data-medical-tab="appointment"]').click();
    await expect(page.locator('#medicalAppointmentBox')).toBeVisible();
    await page.locator('[data-medical-tab="recognition"]').click();
    await expect(page.locator('#medicalHistory')).toBeVisible();
    await page.locator('#closeMedicalModal').click();
    await expect(page.locator('#medicalModal')).not.toBeVisible();
    await page.locator('#medicalFilter').selectOption('appointment_scheduled');
    const scheduling=await page.evaluate(()=>({
      expected:(medicalListSnapshot?.rows||[]).filter(v=>v.active&&v.appointment).length,
      total:document.querySelector('#medicalTotal')?.textContent,
      rows:[...document.querySelectorAll('#medicalTable .medical-row')].length
    }));
    expect(scheduling.rows).toBeLessThanOrEqual(scheduling.expected);
    await page.locator('#medicalFilter').selectOption('all');
    await page.evaluate(()=>{window.YEBENES_RRMM_FAST_PREVIEW=false});
  });
  test('YEB-RRM-04 @auth @rrmm: detalles e historiales de citas, incluidas canceladas',async({page},info)=>{
    info.skip(info.project.name!=='desktop','Comparación de detalles solo desktop');
    test.setTimeout(120000);
    await loginAs(page,'club');
    await openView(page,'medicalView');
    const result=await page.evaluate(async()=>{
      // Establish the legacy reference explicitly. RRM-03 can run independently
      // and Playwright tests must never depend on the previous test's page state.
      window.YEBENES_RRMM_FAST_PREVIEW=false;
      try{
        await renderRemoteMedical({refresh:true});
        const baseline=new Map(remoteClubPlayers.filter(v=>v.active).map(v=>[v.id,v]));
        if(!baseline.size)return {status:'NO_LEGACY_BASELINE',baselineCount:0};
        window.YEBENES_RRMM_FAST_PREVIEW=true;
        if(!canUseIndependentMedicalList())return {status:'PREVIEW_NOT_ALLOWED'};
        await renderRemoteMedical({refresh:true});
        const snapshot=medicalListSnapshot;
        if(!snapshot?.rows?.length)return {status:'NO_SNAPSHOT'};
        const candidates=snapshot.rows.filter(v=>v.active&&baseline.has(v.id));
        const distinct=[],chosen=new Set();
        const add=(predicate)=>{
          const found=candidates.find(v=>!chosen.has(v.id)&&predicate(baseline.get(v.id)));
          if(found){chosen.add(found.id);distinct.push(found)}
        };
        add(v=>(v.appointments||[]).some(a=>a.estado==='cancelada'));
        add(v=>(v.appointments||[]).some(a=>a.estado==='programada'));
        add(v=>(v.medicals||[]).length>1);
        add(v=>!(v.medicals||[]).length);
        for(const v of candidates){if(distinct.length>=5)break;add(u=>u.id===v.id)}
        let compared=0,canceledBaseline=0,canceledDetail=0,mismatches=0;
        const sortIds=rows=>(rows||[]).map(r=>r.id).sort();
        for(const item of distinct){
          const expected=baseline.get(item.id);
          const detailed=await fetchIndependentMedicalDetail(item.id,item);
          compared++;
          canceledBaseline+=(expected.appointments||[]).filter(a=>a.estado==='cancelada').length;
          canceledDetail+=(detailed.appointments||[]).filter(a=>a.estado==='cancelada').length;
          for(const [a,b] of [[expected.medicals,detailed.medicals],[expected.appointments,detailed.appointments]]){
            if(JSON.stringify(sortIds(a))!==JSON.stringify(sortIds(b)))mismatches++;
          }
        }
        return {status:'TEST_READ_ONLY',baselineCount:baseline.size,fastCount:snapshot.rows.filter(v=>v.active).length,compared,canceledBaseline,canceledDetail,mismatches};
      }finally{window.YEBENES_RRMM_FAST_PREVIEW=false}
    });
    await info.attach('rrmm-historicos-muestra-sin-identificadores',{
      body:Buffer.from(JSON.stringify(result,null,2)),contentType:'application/json'
    });
    expect(result.status).toBe('TEST_READ_ONLY');
    expect(result.compared).toBeGreaterThanOrEqual(3);
    expect(result.mismatches).toBe(0);
    expect(result.canceledDetail).toBe(result.canceledBaseline);
  });

});
