'use strict';
const {test,expect}=require('../config/fixtures');
const {available,loginAs,openView}=require('../config/auth');
const {allowWrites}=require('../config/target');
const testSPlayerId=process.env.YEB_CP_TEST_S_PLAYER_ID||'';
const testSTeamId=process.env.YEB_CP_TEST_S_TEAM_ID||'';
const testSSeasonId=process.env.YEB_CP_TEST_S_SEASON_ID||'';
const persistentApproved=allowWrites() &&
  process.env.YEB_COACH_PLAYER_PERSISTENT==='YES_TEST_S_RESET_APPROVED' &&
  [testSPlayerId,testSTeamId,testSSeasonId].every(id=>/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id));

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
    await expect(page.locator('#coachPlayerNoteForm')).toBeHidden();
    await expect(page.locator('#coachPlayerPanelPositions')).toBeVisible();
    await expect(page.locator('#coachPlayerPanelNotes')).toBeHidden();
    await expect(page.locator('#coachPlayerPanelPositions')).toContainText('Historial de posiciones');
    const checked=await page.locator('#coachPlayerPositionsForm input[name="position"]:checked').count();
    if(checked===0)await expect(page.locator('#coachPlayerPrimary')).toBeDisabled();
    else await expect(page.locator('#coachPlayerPrimary')).toBeEnabled();
    await page.locator('#coachPlayerFollowupModal .icon-button').click();
    await expect(page.locator('#coachPlayerFollowupModal')).not.toBeVisible();
  });
  test('YEB-CP-05 @auth @coach: pestañas aisladas, controles estables y notas con scroll',async({page},info)=>{
    info.skip(info.project.name!=='desktop','Validación desktop');
    await loginAs(page,'coach');
    await openView(page,'rostersView');
    const buttons=page.locator('#coachRosterTabContent .roster-track-player');
    await expect(buttons.first()).toBeVisible({timeout:30000});
    await buttons.first().click();
    const dialog=page.locator('#coachPlayerFollowupModal');
    await expect(dialog).toBeVisible();
    const positions=dialog.locator('#coachPlayerPanelPositions');
    const notes=dialog.locator('#coachPlayerPanelNotes');
    const positionsTab=dialog.locator('#coachPlayerTabPositions');
    const notesTab=dialog.locator('#coachPlayerTabNotes');
    await expect(positions).toBeVisible();
    await expect(notes).toBeHidden();
    await expect(positionsTab).toHaveAttribute('aria-selected','true');
    const primary=dialog.locator('#coachPlayerPrimary');
    if(await primary.count()){
      const initial=await primary.boundingBox();
      expect(initial?.width).toBeGreaterThan(0);
      expect(initial?.width).toBeLessThanOrEqual(341);
      const available=positions.locator('input[name="position"]:not(:checked)');
      if(await available.count()){
        await available.first().check();
        const changed=await primary.boundingBox();
        expect(Math.abs(changed.width-initial.width)).toBeLessThanOrEqual(1);
      }
    }
    await notesTab.click();
    await expect(notesTab).toHaveAttribute('aria-selected','true');
    await expect(positionsTab).toHaveAttribute('aria-selected','false');
    await expect(positions).toBeHidden();
    await expect(notes).toBeVisible();
    const textarea=notes.locator('#coachPlayerNote');
    if(await textarea.count()){
      const metrics=await textarea.evaluate(el=>({height:el.getBoundingClientRect().height,
        resize:getComputedStyle(el).resize,overflow:getComputedStyle(el).overflowY}));
      expect(metrics.height).toBeGreaterThanOrEqual(139);
      expect(metrics.height).toBeLessThanOrEqual(141);
      expect(metrics.resize).toBe('none');
      expect(metrics.overflow).toBe('auto');
    }
    await positionsTab.click();
    await expect(positions).toBeVisible();
    await expect(notes).toBeHidden();
    await dialog.locator('#coachPlayerClose').click();
    await expect(dialog).not.toBeVisible();
  });
  test('YEB-CP-06 @auth @coach: campo visual, selección reversible y predominante sin guardar',async({page},info)=>{
    info.skip(info.project.name!=='desktop','Validación desktop');
    await loginAs(page,'coach');
    await openView(page,'rostersView');
    const buttons=page.locator('#coachRosterTabContent .roster-track-player');
    await expect(buttons.first()).toBeVisible({timeout:30000});
    await buttons.first().click();
    const dialog=page.locator('#coachPlayerFollowupModal');
    const pitch=dialog.locator('.coach-player-pitch');
    await expect(pitch).toBeVisible();
    const choices=pitch.locator('input[name="position"]');
    await expect(choices).toHaveCount(18);
    const codes=await choices.evaluateAll(items=>items.map(el=>el.value));
    expect(new Set(codes).size).toBe(18);
    const labels=pitch.locator('.coach-player-pitch-choice');
    await expect(labels).toHaveCount(18);
    for(const label of await labels.all()){
      await expect(label).toHaveAttribute('title',/.+/);
      await expect(label.locator('.coach-player-pitch-tooltip')).toHaveText(/\S/);
    }
    const before=await choices.evaluateAll(items=>items.filter(el=>el.checked).map(el=>el.value));
    const primary=dialog.locator('#coachPlayerPrimary');
    const originalPrimary=await primary.inputValue();
    // Resolve the position code once; never keep a locator filtered by checked state.
    const uncheckedCodes=await choices.evaluateAll(items=>items.filter(el=>!el.checked).map(el=>el.value));
    if(uncheckedCodes.length>0){
      const code=uncheckedCodes[0];
      const checkbox=pitch.locator(`input[name="position"][value="${code}"]`);
      const target=checkbox.locator('xpath=..');
      await checkbox.check();
      await expect(checkbox).toBeChecked();
      await expect(primary.locator(`option[value="${code}"]`)).toHaveCount(1);
      await target.hover();
      await expect(target.locator('.coach-player-pitch-tooltip')).toBeVisible();
      await checkbox.uncheck();
      await expect(checkbox).not.toBeChecked();
    }
    const after=await choices.evaluateAll(items=>items.filter(el=>el.checked).map(el=>el.value));
    expect(after.sort()).toEqual(before.sort());
    expect(await primary.inputValue()).toBe(originalPrimary);
    await dialog.locator('#coachPlayerClose').click();
    await expect(dialog).not.toBeVisible();
  });
  test('YEB-CP-07 @auth @coach: signals are explicit and admin fichas are unavailable',async({page},info)=>{
    info.skip(info.project.name!=='desktop','Validacion desktop');
    await loginAs(page,'coach');
    await openView(page,'rostersView');
    const cards=page.locator('#coachRosterTabContent .roster-player-card');
    await expect(cards.first()).toBeVisible({timeout:30000});
    await expect(page.locator('[data-club-view="clubView"]')).toBeHidden();
    await expect(page.locator('[data-club-view="medicalView"]')).toBeHidden();
    await expect(page.locator('[data-roster-tab="ficha"]')).toHaveCount(0);
    await expect(page.locator('#coachRosterTabContent .roster-open-player')).toHaveCount(0);
    const statuses=await cards.evaluateAll(elements=>elements.map(card=>({
      photo:!!card.querySelector('.roster-player-avatar img'),
      signals:card.querySelectorAll('.roster-eligibility-signal').length,
      hasFicha:/Ficha (?:tramitada|sin tramitar)/.test(card.textContent||''),
      hasRrmm:/RRMM (?:apto y vigente|no apto o no vigente)/.test(card.textContent||''),
      ready:!!card.querySelector('.roster-eligibility-result.is-ready'),
      positive:card.querySelectorAll('.roster-eligibility-signal.is-ready').length
    })));
    expect(statuses.length).toBeGreaterThan(0);
    for(const s of statuses){
      expect(s.photo).toBe(true);
      expect(s.signals).toBe(2);
      expect(s.hasFicha).toBe(true);
      expect(s.hasRrmm).toBe(true);
      expect(s.ready).toBe(s.positive===2);
    }
  });
  test('YEB-CP-08 @auth @coach: restricted server projection and wrong-grant denial',async({page},info)=>{
    info.skip(info.project.name!=='desktop','Validacion desktop');
    await loginAs(page,'coach');
    await openView(page,'rostersView');
    await expect(page.locator('#coachRosterTabContent .roster-player-card').first()).toBeVisible({timeout:30000});
    const outcome=await page.evaluate(async()=>{
      const p_temporada_id=dbActiveSeason()?.id;
      const p_persona_rol_id=activeProfileForRole()?.grantId;
      if(!p_temporada_id||!p_persona_rol_id)return {status:'MISSING_SCOPE'};
      const good=await sb.rpc('plantilla_alineabilidad_v1',{p_temporada_id,p_persona_rol_id});
      const denied=await sb.rpc('plantilla_alineabilidad_v1',{
        p_temporada_id,p_persona_rol_id:'00000000-0000-4000-8000-000000000001'
      });
      return {status:'CHECKED',success:!good.error&&Array.isArray(good.data)&&good.data.length>0,
        safe:(good.data||[]).every(row=>typeof row.ficha_tramitada==='boolean'&&
          typeof row.reconocimiento_vigente==='boolean'&&
          !('resultado' in row)&&!('inscripcion_estado' in row)&&
          !('fecha_valido_hasta' in row)&&!('storage_path' in row)),
        denied:!denied.error&&Array.isArray(denied.data)&&denied.data.length===0};
    });
    expect(outcome).toEqual({status:'CHECKED',success:true,safe:true,denied:true});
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
    const target=await page.evaluate(()=>({environment:window.YEBENES_ENVIRONMENT,
      origin:window.YEBENES_CONFIG?.supabaseUrl}));
    expect(target).toEqual({environment:'test',origin:'https://eenzhtnwnimpqurjpaok.supabase.co'});
    await openView(page,'rostersView');
    await expect.poll(async()=>page.evaluate(async({player,team,season})=>{
      const active=dbActiveSeason()?.id===season;
      const authorized=activeProfileCoachAssignments().some(a=>a.teamId===team);
      const roster=await rosterAuthorizedPlayers();
      return active&&authorized&&roster.some(r=>r.id===player&&r.active&&r.assignment?.equipo_id===team);
    },{player:testSPlayerId,team:testSTeamId,season:testSSeasonId}),
      {timeout:30000,message:'Fixture TEST-S no visible para el entrenador y temporada autorizados'}).toBe(true);
    const result=await page.evaluate(async({player,team,season})=>{
      if(window.YEBENES_ENVIRONMENT!=='test'||window.YEBENES_CONFIG?.name!=='TEST')return {status:'DENIED_TARGET'};
      const p_temporada_id=season,p_equipo_id=team,p_jugador_id=player;
      const roster=await rosterAuthorizedPlayers();
      if(dbActiveSeason()?.id!==season||!activeProfileCoachAssignments().some(a=>a.teamId===team)||
         !roster.some(r=>r.id===player&&r.active&&r.assignment?.equipo_id===team))return {status:'NO_SYNTHETIC_ROSTER'};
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
    },{player:testSPlayerId,team:testSTeamId,season:testSSeasonId});
    // No personal identifiers or comments are attached to CI artifacts.
    expect(result).toEqual({status:'VERIFIED',twoDistinctWrites:true,newestMatches:true,previousMatches:true,
      previousClosed:true,oneOpen:true,noteFound:true,serverActor:true,serverDate:true});
  });
  test('YEB-CP-04 @transactional @coach: posiciones inválidas rechazadas',async({page},info)=>{
    info.skip(info.project.name!=='desktop','Solo desktop');
    info.skip(!persistentApproved,'TEST-S: requiere opt-in, UUID inventariado y RESET autorizado');
    await loginAs(page,'coach');
    const target=await page.evaluate(()=>({environment:window.YEBENES_ENVIRONMENT,
      origin:window.YEBENES_CONFIG?.supabaseUrl}));
    expect(target).toEqual({environment:'test',origin:'https://eenzhtnwnimpqurjpaok.supabase.co'});
    await openView(page,'rostersView');
    // As in CP-03, wait for the asynchronous coach assignments, active
    // season and roster to settle before asserting a negative RPC write.
    // A missing fixture must never count as a successful authorization test.
    await expect.poll(async()=>page.evaluate(async({player,team,season})=>{
      const active=dbActiveSeason()?.id===season;
      const authorized=activeProfileCoachAssignments().some(a=>a.teamId===team);
      const roster=await rosterAuthorizedPlayers();
      return active&&authorized&&roster.some(r=>r.id===player&&r.active&&r.assignment?.equipo_id===team);
    },{player:testSPlayerId,team:testSTeamId,season:testSSeasonId}),
      {timeout:30000,message:'Fixture TEST-S no visible para el entrenador y temporada autorizados'}).toBe(true);
    const result=await page.evaluate(async({player,team,season})=>{
      if(window.YEBENES_ENVIRONMENT!=='test'||window.YEBENES_CONFIG?.name!=='TEST')return {status:'DENIED_TARGET'};
      const p_temporada_id=season,p_equipo_id=team,p_jugador_id=player;
      const roster=await rosterAuthorizedPlayers();
      if(dbActiveSeason()?.id!==season||!activeProfileCoachAssignments().some(a=>a.teamId===team)||
         !roster.some(r=>r.id===player&&r.active&&r.assignment?.equipo_id===team))return {status:'NO_SYNTHETIC_ROSTER'};
      const before=await sb.rpc('seguimiento_jugador_v1',{p_jugador_id,p_temporada_id,p_equipo_id});
      if(before.error)return {status:'READ_FAILED'};
      const bad=await sb.rpc('guardar_posiciones_seguimiento_v1',{
        p_jugador_id,p_temporada_id,p_equipo_id,p_opciones:['central_d'],p_predominante:'falso_nueve'});
      const after=await sb.rpc('seguimiento_jugador_v1',{p_jugador_id,p_temporada_id,p_equipo_id});
      if(after.error)return {status:'POST_READ_FAILED'};
      return {status:'CHECKED',rejected:!!bad.error,code:bad.error?.code,
        unchanged:JSON.stringify(before.data)===JSON.stringify(after.data)};
    },{player:testSPlayerId,team:testSTeamId,season:testSSeasonId});
    expect(result.status).toBe('CHECKED');
    expect(result.rejected).toBe(true);
    expect(result.code).toBe('22023');
    expect(result.unchanged).toBe(true);
  });
});
