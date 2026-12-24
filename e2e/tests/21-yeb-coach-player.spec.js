'use strict';
const {test,expect}=require('../config/fixtures');
const {available,loginAs,openView}=require('../config/auth');
const {allowWrites}=require('../config/target');
const testSPlayerId=process.env.YEB_CP_TEST_S_PLAYER_ID||'';
const persistentApproved=allowWrites() &&
  process.env.YEB_COACH_PLAYER_PERSISTENT==='YES_TEST_S_RESET_APPROVED' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(testSPlayerId);

test.describe('COACH-PLAYER-01 · seguimiento deportivo TEST',()=>{
  test.skip(!available('coach'),'Sin entrenador TEST-ACCESS');
  test('YEB-CP-01 @auth @coach: agrupación, historial y notas en lectura sin escrituras',async({page},info)=>{
    info.skip(info.project.name!=='desktop','Validación desktop');
    await loginAs(page,'coach');
    await openView(page,'rostersView');
    await expect(page.locator('.coach-player-position-group').first()).toBeVisible({timeout:30000});
    const buttons=page.locator('#coachRosterTabContent .roster-track-player');
    expect(await buttons.count(),'TEST-S necesita un jugador con equipo asignado al entrenador').toBeGreaterThan(0);
    await buttons.first().click();
    await expect(page.locator('#coachPlayerFollowupModal')).toBeVisible();
    await expect(page.locator('#coachPlayerPositionsForm')).toBeVisible();
    await expect(page.locator('#coachPlayerNoteForm')).toBeVisible();
    await expect(page.locator('#coachPlayerFollowupBody')).toContainText('Historial de posiciones');
    await expect(page.locator('#coachPlayerFollowupBody')).toContainText('Notas del cuerpo técnico');
    const checked=await page.locator('#coachPlayerPositionsForm input[name="position"]:checked').count();
    if(checked===0)await expect(page.locator('#coachPlayerPrimary')).toBeDisabled();
    else await expect(page.locator('#coachPlayerPrimary')).toBeEnabled();
    await page.locator('#coachPlayerFollowupModal .icon-button').click();
    await expect(page.locator('#coachPlayerFollowupModal')).not.toBeVisible();
  });
  test('YEB-CP-02 @auth @coach: rechaza lectura y escritura de UUID no autorizado',async({page},info)=>{
    info.skip(info.project.name!=='desktop','Validación desktop');
    await loginAs(page,'coach');
    await openView(page,'rostersView');
    // renderAssignedRosters() loads coach assignments and roster asynchronously.
    // Do not infer backend authorization results from an uninitialized UI state.
    await expect(page.locator('#coachRosterTabContent .roster-track-player').first(),
      'El entrenador TEST debe tener un equipo y al menos un jugador asignado').toBeVisible({timeout:30000});
    const result=await page.evaluate(async()=>{
      const p_temporada_id=dbActiveSeason()?.id,p_equipo_id=coachRosterSelectedTeam;
      if(!p_temporada_id||!p_equipo_id)return {status:'NO_ASSIGNED_TEAM'};
      // Prove the deployed read RPC is available for this authorized team.
      const roster=await sb.rpc('seguimiento_plantilla_v1',{p_temporada_id,p_equipo_id});
      if(roster.error||!Array.isArray(roster.data))return {status:'BASELINE_RPC_FAILED',code:roster.error?.code||null};
      // Deliberately non-existent UUID: this checks negative ACL handling, not
      // unauthorized access to any real player's personal information.
      const p_jugador_id='00000000-0000-4000-8000-000000000001';
      const read=await sb.rpc('seguimiento_jugador_v1',{p_jugador_id,p_temporada_id,p_equipo_id});
      const write=await sb.rpc('anadir_nota_seguimiento_v1',{p_jugador_id,p_temporada_id,p_equipo_id,p_comentario:'No debe guardarse'});
      return {status:'CHECKED',readDenied:read.error?.code==='42501',writeDenied:write.error?.code==='42501'};
    });
    expect(result).toEqual({status:'CHECKED',readDenied:true,writeDenied:true});
  });
  test('YEB-CP-03 @transactional @coach: nota, cambios de predominante e historial persistente',async({page},info)=>{
    info.skip(info.project.name!=='desktop','Solo desktop');
    info.skip(!persistentApproved,'TEST-S: requiere opt-in, UUID inventariado y RESET autorizado');
    test.setTimeout(120000);
    await loginAs(page,'coach');
    await openView(page,'rostersView');
    await expect(page.locator('#coachRosterTabContent .roster-track-player').first()).toBeVisible({timeout:30000});
    const result=await page.evaluate(async(testPlayerId)=>{
      if(window.YEBENES_ENVIRONMENT!=='test'||window.YEBENES_CONFIG?.name!=='TEST')return {status:'DENIED_TARGET'};
      const p_temporada_id=dbActiveSeason()?.id,p_equipo_id=coachRosterSelectedTeam;
      const roster=await rosterAuthorizedPlayers();
      const item=roster.find(r=>r.id===testPlayerId&&r.active&&r.assignment?.equipo_id===p_equipo_id);
      if(!item||!p_temporada_id)return {status:'NO_SYNTHETIC_ROSTER'};
      const p_jugador_id=item.id;
      const before=await sb.rpc('seguimiento_jugador_v1',{p_jugador_id,p_temporada_id,p_equipo_id});
      if(before.error)return {status:'READ_FAILED'};
      const initial=before.data.posiciones.find(x=>!x.hasta)?.predominante;
      const a=initial==='lateral_d'?'central_d':'lateral_d';
      const b=initial==='pivote'?'medio_centro':'pivote';
      const first=await sb.rpc('guardar_posiciones_seguimiento_v1',{
        p_jugador_id,p_temporada_id,p_equipo_id,p_opciones:[a,b],p_predominante:a});
      if(first.error)return {status:'FIRST_FAILED'};
      const second=await sb.rpc('guardar_posiciones_seguimiento_v1',{
        p_jugador_id,p_temporada_id,p_equipo_id,p_opciones:[a,b],p_predominante:b});
      if(second.error)return {status:'SECOND_FAILED'};
      const text='TEST-S COACH-PLAYER-01 '+new Date().toISOString();
      const note=await sb.rpc('anadir_nota_seguimiento_v1',{
        p_jugador_id,p_temporada_id,p_equipo_id,p_comentario:text});
      if(note.error)return {status:'NOTE_FAILED'};
      const after=await sb.rpc('seguimiento_jugador_v1',{p_jugador_id,p_temporada_id,p_equipo_id});
      if(after.error)return {status:'POST_READ_FAILED'};
      const items=after.data.posiciones,record=after.data.notas.find(n=>n.id===note.data);
      return {status:'VERIFIED',twoDistinctWrites:first.data!==second.data,
        newestMatches:items[0]?.predominante===b,previousMatches:items[1]?.predominante===a,
        previousClosed:!!items[1]?.hasta,oneOpen:items.filter(x=>!x.hasta).length===1,
        noteFound:record?.comentario===text,serverActor:!!record?.entrenador,serverDate:!!record?.fecha};
    },testSPlayerId);
    // No personal identifiers or comments are attached to CI artifacts.
    expect(result).toEqual({status:'VERIFIED',twoDistinctWrites:true,newestMatches:true,previousMatches:true,
      previousClosed:true,oneOpen:true,noteFound:true,serverActor:true,serverDate:true});
  });
  test('YEB-CP-04 @transactional @coach: posiciones inválidas rechazadas',async({page},info)=>{
    info.skip(info.project.name!=='desktop','Solo desktop');
    info.skip(!persistentApproved,'TEST-S: requiere opt-in, UUID inventariado y RESET autorizado');
    await loginAs(page,'coach');
    await openView(page,'rostersView');
    await expect(page.locator('#coachRosterTabContent .roster-track-player').first()).toBeVisible({timeout:30000});
    const result=await page.evaluate(async(testPlayerId)=>{
      if(window.YEBENES_ENVIRONMENT!=='test')return {status:'DENIED_TARGET'};
      const p_temporada_id=dbActiveSeason()?.id,p_equipo_id=coachRosterSelectedTeam;
      const roster=await rosterAuthorizedPlayers();
      const p_jugador_id=roster.find(r=>r.id===testPlayerId&&r.active&&r.assignment?.equipo_id===p_equipo_id)?.id;
      if(!p_jugador_id)return {status:'NO_SYNTHETIC_ROSTER'};
      const before=await sb.rpc('seguimiento_jugador_v1',{p_jugador_id,p_temporada_id,p_equipo_id});
      if(before.error)return {status:'PRE_READ_FAILED'};
      const bad=await sb.rpc('guardar_posiciones_seguimiento_v1',{
        p_jugador_id,p_temporada_id,p_equipo_id,p_opciones:['central_d'],p_predominante:'falso_nueve'});
      const after=await sb.rpc('seguimiento_jugador_v1',{p_jugador_id,p_temporada_id,p_equipo_id});
      if(after.error)return {status:'POST_READ_FAILED'};
      const positions=items=>JSON.stringify(items.map(x=>({id:x.id,predominante:x.predominante,opciones:x.opciones,desde:x.desde,hasta:x.hasta})));
      return {status:'CHECKED',rejected:!!bad.error,code:bad.error?.code,unchanged:positions(before.data.posiciones)===positions(after.data.posiciones),notesUnchanged:before.data.notas.length===after.data.notas.length};
    },testSPlayerId);
    expect(result.status).toBe('CHECKED');
    expect(result.rejected).toBe(true);
    expect(result.code).toBe('22023');
    expect(result.unchanged).toBe(true);
    expect(result.notesUnchanged).toBe(true);
  });
});
