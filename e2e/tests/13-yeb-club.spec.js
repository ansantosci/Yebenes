const {test,expect}=require('../config/fixtures');
const {available,loginAs,openView,openSidebar,visibleNav}=require('../config/auth');
const desktop=t=>t.skip(t.project.name!=='desktop','Funcionales autenticadas solo desktop');
async function club(page){await loginAs(page,'club');await expect(page.locator('#clubView')).toBeVisible();}
async function advancedList(page){
  await page.locator('[data-fch4-mode="list"]').click();
  await expect(page.locator('#fch4AdvancedArea')).toBeVisible();
  await expect(page.locator('#fch4ControlBoard')).toBeHidden();
}
test.describe('TEST-ACCESS Club (solo lectura)',()=>{
 test.skip(!available('club'),'Sin E2E_TEST_PASSWORD; no certificar Club');
 test('YEB-CLB-01 @auth @dataset: Club carga Fichas y muestra jugadores del dataset',async({page},t)=>{desktop(t);await club(page);await advancedList(page);
  await expect(page.locator('#adminTable tr').first()).toBeVisible({timeout:30000});
  await expect(page.locator('#adminTable')).not.toContainText(/No se (han podido|puede) cargar|Cargando datos|Sin permisos/i);
  await expect.poll(async()=>await page.locator('#adminTable tr.admin-row[data-id]').count(),{timeout:25000}).toBeGreaterThan(0);
 });
 test('YEB-CLB-02 @auth: filtros Fichas modifican la búsqueda y se pueden limpiar',async({page},t)=>{desktop(t);await club(page);
  await expect(page.locator('#searchInput')).toBeVisible();
  await page.locator('#searchInput').fill('NO_EXISTE_E2E_987654');
  await expect(page.locator('#searchInput')).toHaveValue('NO_EXISTE_E2E_987654');
  await page.locator('#statusFilter').selectOption('pending');
  await expect(page.locator('#statusFilter')).toHaveValue('pending');
  await page.locator('#searchInput').clear();await page.locator('#statusFilter').selectOption('all');
  await expect(page.locator('#clubView')).toBeVisible();
 });
 test('YEB-CLB-03 @auth: RRMM carga vista y permite filtros reversibles',async({page},t)=>{desktop(t);await club(page);await openView(page,'medicalView');
  await expect(page.locator('#medicalTable')).toBeAttached();
  await expect(page.locator('#medicalFilter')).toBeVisible();
  await page.locator('#medicalFilter').selectOption('soon');await expect(page.locator('#medicalFilter')).toHaveValue('soon');
  await page.locator('#medicalFilter').selectOption('all');await expect(page.locator('#medicalFilter')).toHaveValue('all');
 });
 test('YEB-CLB-04 @auth: Entrenadores carga su listado y filtros',async({page},t)=>{desktop(t);await club(page);await openView(page,'coachesView');
  await expect(page.locator('#coachSearch')).toBeVisible();await page.locator('#coachSearch').fill('E2E_SIN_COINCIDENCIA');
  await expect(page.locator('#coachSearch')).toHaveValue('E2E_SIN_COINCIDENCIA');await page.locator('#coachSearch').clear();
 });
 test('YEB-CLB-05 @auth: Estructura remota permite consultar temporadas sin exponer altas locales',async({page},t)=>{desktop(t);await club(page);await openView(page,'structureView');
  await expect(page.locator('#seasonsTable')).toBeAttached();
  await expect(page.locator('#structureTeamsTable')).toBeAttached();
  await expect.poll(()=>page.locator('#seasonsTable tr').count(),{timeout:30000}).toBeGreaterThan(0);
  await expect(page.locator('#structureSeasonName')).not.toBeEmpty();
  // En modo Supabase dbStructureLoaded=true; crear temporadas locales esta deshabilitado.
  // Afirmar su ocultacion es parte del contrato, no omitir el caso.
  await expect(page.locator('#openSeasonModal')).toBeHidden();
  await expect(page.locator('#seasonModal')).toBeHidden();
 });
 test('YEB-CLB-06 @auth @dataset: Club abre configuracion de un equipo existente y la cierra sin guardar',async({page},t)=>{desktop(t);await club(page);await openView(page,'structureView');
  // En Supabase se gestionan equipos existentes, pero no se ofrecen altas locales.
  await expect(page.locator('#openTeamModal')).toBeHidden();
  const rows=page.locator('#structureTeamsTable tr.structure-team-row');
  await expect.poll(()=>rows.count(),{timeout:30000}).toBeGreaterThan(0);
  await expect(rows.first()).toBeVisible();
  await rows.first().click();
  await expect(page.locator('#teamModal')).toBeVisible();
  await expect(page.locator('#teamForm')).toBeVisible();
  await page.locator('#cancelTeam').click();
  await expect(page.locator('#teamModal')).toBeHidden();
 });
 test('YEB-CLB-07 @auth: Club sin people.manage no ve administración de Personas',async({page},t)=>{desktop(t);await club(page);
  const nav=await visibleNav(page);
  expect(nav).not.toContain('personsView');
  await expect(page.locator('#openPersonModal')).toBeHidden();
 });
 test('YEB-CLB-08 @auth: Patrocinadores y modal de alta, sin guardar',async({page},t)=>{desktop(t);await club(page);await openView(page,'sponsorsView');
  await expect(page.locator('#sponsorAdminList')).toBeVisible();await page.locator('#openSponsorModal').click();
  await expect(page.locator('#sponsorModal')).toBeVisible();await expect(page.locator('#sponsorForm')).toBeVisible();
  await page.locator('#cancelSponsor').click();await expect(page.locator('#sponsorModal')).toBeHidden();
 });
 test('YEB-CLB-09 @auth: Equipaciones muestra las seis subáreas',async({page},t)=>{desktop(t);await club(page);await openView(page,'equipmentView');
  for(const tab of ['summary','needs','stock','orders','deliveries','config']){
   const b=page.locator(`[data-equipment-tab="${tab}"]`);await expect(b).toBeVisible();await b.click();
   await expect(b).toHaveClass(/active/);await expect(page.locator('#equipmentContent')).not.toBeEmpty();
  }
 });
 test('YEB-CLB-10 @auth: RFFM muestra resultados en caché sin invocar actualización',async({page},t)=>{desktop(t);await club(page);await openSidebar(page);
  const b=page.locator('#rffmResultsNavButton');await expect(b).toBeVisible();await b.click();
  await expect(page.locator('#rffmResultsModal')).toBeVisible();
  await expect(page.locator('#rffmResultsContent')).not.toBeEmpty({timeout:25000});
  await page.locator('#closeRffmResults').click();await expect(page.locator('#rffmResultsModal')).toBeHidden();
 });
 test('YEB-CLB-11 @auth: Histórico carga sin cambiar fichas',async({page},t)=>{desktop(t);await club(page);await openView(page,'historyView');
  await expect(page.locator('#historyPlayerSearch')).toBeAttached();
  await page.locator('#historyPlayerSearch').fill('NO_EXISTE_E2E_123');
  await expect(page.locator('#historyPlayerSearch')).toHaveValue('NO_EXISTE_E2E_123');
 });
 test('YEB-CLB-12 @auth: opciones accesibles obedecen capacidades frontend',async({page},t)=>{desktop(t);await club(page);
  const nav=await visibleNav(page);
  expect(nav).toContain('clubView');expect(nav).toContain('medicalView');
  expect(nav).toContain('structureView');expect(nav).toContain('equipmentView');
 });
});

test.describe('Fichas: detalle e integridad (Club TEST)',()=>{
 test.skip(!available('club'),'Sin credenciales Club TEST-ACCESS');
 test('YEB-CLB-13 @auth @dataset: abrir ficha existente y navegar pestañas sin guardar',async({page},t)=>{
  desktop(t);await club(page);await advancedList(page);
  await expect(page.locator('#adminTable tr.admin-row[data-id]').first()).toBeVisible({timeout:30000});
  await page.locator('#adminTable tr.admin-row[data-id]').first().click();
  await expect(page.locator('#adminPlayerModal')).toBeVisible({timeout:30000});
  for(const tab of ['summary','data','docs','medical','economic','history']){
   const b=page.locator(`#adminPlayerTabs [data-player-tab="${tab}"]`);
   await expect(b).toBeAttached();await b.click();await expect(b).toHaveClass(/active/);
  }
  await page.locator('#closeAdminModal').click();await expect(page.locator('#adminPlayerModal')).toBeHidden();
 });
 test('YEB-CLB-14 @auth @dataset: listado de fichas conserva identidad tras recargar',async({page},t)=>{
  desktop(t);await club(page);await advancedList(page);
  await expect(page.locator('#adminTable tr.admin-row[data-id]').first()).toBeVisible({timeout:30000});
  const before=await page.locator('#adminTable tr.admin-row[data-id]').first().getAttribute('data-id');
  await page.reload({waitUntil:'domcontentloaded'});
  await advancedList(page);
  await expect(page.locator('#clubView')).toBeVisible({timeout:30000});
  await expect(page.locator('#adminTable tr.admin-row[data-id]').first()).toBeVisible({timeout:30000});
  const after=await page.locator('#adminTable tr.admin-row[data-id]').first().getAttribute('data-id');
  expect(after).toBe(before);
 });
 test('YEB-CLB-15 @auth: paginación cambia tamaño y recuerda preferencia',async({page},t)=>{
  desktop(t);await club(page);await advancedList(page);
  await expect(page.locator('#clubPaginationTop .pagination-size')).toBeVisible({timeout:30000});
  const size=page.locator('#clubPaginationTop .pagination-size');
  await size.selectOption('25');await expect(size).toHaveValue('25');
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('yebenes-list-page-size-v1'))).not.toBeNull();
 });
});

// FCH-1 regression (READ ONLY): these scenarios use an authorized Club JWT
// and do not bypass the fixture's write protections or mutate TEST/DEMO.
test.describe('BIGBANG-FICHAS: temporada y responsable (solo lectura)',()=>{
 test.skip(!available('club'),'Sin credenciales Club TEST-ACCESS');
 test('YEB-FCH-02 @auth @readonly: cambiar temporada recarga la RPC con la temporada elegida',async({page},t)=>{
  desktop(t);await club(page);
  const select=page.locator('#seasonContextSelect');
  if(!await select.isVisible())t.skip(true,'Sin selector de gestión para este perfil');
  const options=await select.locator('option').evaluateAll(nodes=>nodes.map(el=>el.value));
  if(options.length<2)t.skip(true,'Solo existe una temporada en TEST');
  const initial=await select.inputValue();const target=options.find(id=>id!==initial);
  const request=page.waitForRequest(req=>req.url().includes('/rpc/participacion_autorizada_v1')&&
    req.method()==='POST'&&req.postDataJSON()?.p_temporada_id===target,{timeout:30000});
  await select.selectOption(target);
  await request;
  await expect(select).toHaveValue(target);
  await expect(page.locator('#adminTable')).not.toContainText('Cargando fichas', {timeout:30000});
  // Restore previous context without writing business data.
  await select.selectOption(initial);
  await expect(select).toHaveValue(initial);
 });
 test('YEB-FCH-03 @auth @readonly: fase federativa y responsable son filtros independientes',async({page},t)=>{
  desktop(t);await club(page);
  const phase=page.locator('#statusFilter'),owner=page.locator('#clubPendingActorFilter');
  await expect(phase).toBeVisible();await expect(owner).toBeVisible();
  await phase.selectOption('datos_validados');await expect(phase).toHaveValue('datos_validados');
  await owner.selectOption('club');await expect(owner).toHaveValue('club');
  await expect(page.locator('#adminTable')).not.toContainText('Cargando fichas');
  await owner.selectOption('familia');await expect(owner).toHaveValue('familia');
  await owner.selectOption('all');await phase.selectOption('all');
  await expect(phase).toHaveValue('all');await expect(owner).toHaveValue('all');
 });
});

// FCH-2 browser coverage: real Club session and real TEST data, read-only.
// A pending document is not proof of an open correction request to the family.
test.describe('BIGBANG-FICHAS FCH-2: propietario de la siguiente accion (solo lectura)',()=>{
 test.skip(!available('club'),'Sin credenciales Club TEST-ACCESS');
 test('YEB-FCH-25 @auth @readonly: revision inicial corresponde al Club, no a familia',async({page},t)=>{
  desktop(t);await club(page);await advancedList(page);
  const phase=page.locator('#statusFilter');
  const owner=page.locator('#clubPendingActorFilter');
  const rows=page.locator('#adminTable tr.admin-row[data-id]');
  await expect(phase).toBeVisible();await expect(owner).toBeVisible();
  await expect.poll(()=>rows.count(),{timeout:30000}).toBeGreaterThan(0);
  // Restrict to a server-defined phase rather than relying on a fixed dataset count.
  await phase.selectOption('pendiente_revision_inicial');
  await owner.selectOption('club');
  await expect.poll(()=>rows.count(),{timeout:30000}).toBeGreaterThan(0);
  await expect(rows.first().locator('.workflow-pill')).toHaveClass(/pendiente_revision_inicial/);
  // Same phase must never be treated as an outstanding family correction request.
  await owner.selectOption('familia');
  await expect.poll(()=>rows.count(),{timeout:30000}).toBe(0);
  await expect(page.locator('#adminTable')).toContainText('No hay jugadores que coincidan con los filtros.');
  // Reset both filters, including pagination, without any write request.
  await owner.selectOption('all');await phase.selectOption('all');
  await expect.poll(()=>rows.count(),{timeout:30000}).toBeGreaterThan(0);
  await expect(phase).toHaveValue('all');await expect(owner).toHaveValue('all');
 });
});

// FCH-3A responsive regression. Authenticated Club TEST, no writes.
test.describe('BIGBANG-FICHAS FCH-3A: filtros responsive (solo lectura)',()=>{
 test.skip(!available('club'),'Sin credenciales Club TEST-ACCESS');
 for(const width of [390,768,1280,1716]){
  test(`YEB-FCH-26 @auth @readonly: filtros dentro del viewport ${width}px`,async({page})=>{
   await page.setViewportSize({width,height:900});await club(page);
   const filters=page.locator('#clubView .fichas-filters');
   await expect(filters).toBeVisible();
   for(const selector of ['#searchInput','#clubCategoryFilter','#clubTeamFilter','#clubPaymentFilter','#clubMedicalFilter','#statusFilter','#clubPendingActorFilter']){
    const el=page.locator(selector);if(!(await el.isVisible()))continue;
    const box=await el.boundingBox();expect(box,selector).not.toBeNull();
    expect(box.x,selector).toBeGreaterThanOrEqual(-1);
    expect(box.x+box.width,selector).toBeLessThanOrEqual(width+1);
   }
   const box=await filters.boundingBox();expect(box.x+box.width).toBeLessThanOrEqual(width+1);
  });
 }
});

// FCH-3B: no writes; filters are independent of pagination and preserve scope.
test.describe('BIGBANG-FICHAS FCH-3B: cola administrativa (solo lectura)',()=>{
 test.skip(!available('club'),'Sin credenciales Club TEST-ACCESS');
 test('YEB-FCH-27 @auth @readonly: cola, KPI y filtros coherentes',async({page},t)=>{
  desktop(t);await club(page);await advancedList(page);
  const filter=page.locator('#clubPendingActorFilter');
  const count=page.locator('#clubPaginationTop');
  await expect(filter).toBeVisible();
  for(const key of ['review_data','review_docs','docs_incomplete','familia','no_assigned_action']){
   await filter.selectOption(key);await expect(filter).toHaveValue(key);
   await expect(count).toBeVisible();
   await expect(page.locator('#adminTable tr').first()).toBeVisible();
  }
  await filter.selectOption('review_data');
  await expect.poll(()=>page.locator('#adminTable tr.admin-row[data-id]').count(),{timeout:30000}).toBeGreaterThan(0);
  await filter.selectOption('familia');
  // The number may be zero or positive; never assume a fixed TEST dataset.
  await expect(page.locator('#adminTable tr').first()).toBeVisible();
  await filter.selectOption('all');await expect(filter).toHaveValue('all');
 });
});

// FCH-3C: authenticated, read-only contextual entry and return to existing list.
test.describe('BIGBANG-FICHAS FCH-3C: navegacion contextual (solo lectura)',()=>{
 test.skip(!available('club'),'Sin credenciales Club TEST-ACCESS');
 test('YEB-FCH-28 @auth @readonly: cola revisar datos abre Datos y conserva filtros',async({page},t)=>{
  desktop(t);await club(page);await advancedList(page);
  const queue=page.locator('#clubPendingActorFilter');
  await queue.selectOption('review_data');
  const row=page.locator('#adminTable tr.admin-row[data-id]').first();
  await expect(row).toBeVisible({timeout:30000});
  await row.click();
  const modal=page.locator('#adminPlayerModal');await expect(modal).toBeVisible({timeout:30000});
  await expect(modal.locator('[data-player-tab="data"]')).toHaveAttribute('aria-selected','true');
  await page.locator('#closeAdminModal').click();
  await expect(modal).toBeHidden();
  await expect(queue).toHaveValue('review_data');
  await expect(row).toBeVisible();
 });
});

// FCH-4/I2 read-only browser acceptance. Dashboard actions only select
// existing filters; they never submit mutations or impersonate permissions.
test.describe('FCH-4: Centro de Control (solo lectura)',()=>{
 test.skip(!available('club'),'Sin credenciales Club TEST-ACCESS');
 test('YEB-FCH-29 @auth @readonly: escritorio presenta flujo, matriz y filtros reversibles',async({page},t)=>{
  desktop(t);await club(page);
  const board=page.locator('#fch4ControlBoard');await expect(board).toBeVisible();
  await expect(board.locator('.ops-flow [data-ops-stage="datos_validados"]')).toBeVisible({timeout:30000});
  await expect(board.locator('.ops-matrix-desktop')).toBeVisible();
  await expect(board.locator('[data-ops-owner="waiting_any_family"]')).toBeVisible();
  await board.locator('.ops-flow [data-ops-stage="datos_validados"]').click();
  await expect(page.locator('#statusFilter')).toHaveValue('datos_validados');
  await board.locator('[data-ops-owner="waiting_any_family"]').click();
  await expect(page.locator('#clubPendingActorFilter')).toHaveValue('waiting_any_family');
  await board.locator('[data-ops-clear]').click();
  await expect(page.locator('#statusFilter')).toHaveValue('all');
  await expect(page.locator('#clubPendingActorFilter')).toHaveValue('all');
  await expect(page.locator('#clubTeamFilter')).toHaveValue('all');
 });
 test('YEB-FCH-30 @auth @mobile @readonly: móvil enseña estados y equipos en tarjetas legibles',async({page},t)=>{
  t.skip(t.project.name!=='mobile-chrome','Cobertura visual solo mobile-chrome');
  await club(page);
  const board=page.locator('#fch4ControlBoard');
  await expect(board.locator('.ops-matrix-mobile')).toBeVisible({timeout:30000});
  await expect(board.locator('.ops-matrix-desktop')).toBeHidden();
  await expect(board.locator('.ops-flow [data-ops-stage]')).toHaveCount(5);
  await expect(board.locator('[data-ops-owner="club"]')).toBeVisible();
  await expect(board.locator('[data-ops-owner="waiting_any_family"]')).toBeVisible();
 });
});

// FCH-4/I3: functional browser acceptance. Opens only authorized existing
// dialogs; no RPC write, form submit or administrative state transition.
test.describe('FCH-4: mesa de resolución y panel contextual (solo lectura)',()=>{
 test.skip(!available('club'),'Sin credenciales Club TEST-ACCESS');
 test('YEB-FCH-31 @auth @readonly: panel selecciona actuaciones sin perder filtros',async({page},t)=>{
  desktop(t);await club(page);
  const board=page.locator('#fch4ControlBoard');
  await expect(board.locator('#opsTasksTitle')).toBeVisible({timeout:30000});
  const queue=board.locator('[data-ops-task]');
  if(await queue.count()>0){
   const first=queue.first();await first.click();await expect(first).toHaveAttribute('aria-pressed','true');
   await expect(board.locator('.ops-task-detail')).toBeVisible();
   if(await queue.count()>1){await queue.nth(1).click();await expect(board.locator('[data-ops-task]').nth(1)).toHaveAttribute('aria-pressed','true');}
  }else await expect(board.locator('.ops-task-list .ops-empty')).toBeVisible();
  await expect(page.locator('#clubTeamFilter')).toHaveValue('all');
  await expect(page.locator('#clubPendingActorFilter')).toHaveValue('all');
 });
 test('YEB-FCH-32 @auth @readonly: revisión inicial abre la tramitación real en Resumen',async({page},t)=>{
  desktop(t);await club(page);
  const board=page.locator('#fch4ControlBoard');
  await page.locator('#clubPendingActorFilter').selectOption('review_data');
  const review=board.locator('.ops-fiche-action').filter({hasText:'Revisar datos iniciales'}).first();
  await expect(review).toBeVisible({timeout:30000});
  const open=review.locator('[data-ops-open-task]:not([disabled])');
  await expect(open).toBeEnabled();await open.click();
  const modal=page.locator('#adminPlayerModal');await expect(modal).toBeVisible({timeout:30000});
  await expect(modal.locator('[data-player-tab="summary"]')).toHaveAttribute('aria-selected','true');
  await expect(modal.locator('#playerWorkflowSection')).toHaveClass(/ops-target-requirement/);
  await expect(modal.locator('#advanceStatus')).toBeVisible();
  await page.locator('#closeAdminModal').click();await expect(modal).toBeHidden();
  await expect(page.locator('#clubPendingActorFilter')).toHaveValue('review_data');
  await expect(board.locator('#opsTasksTitle')).toBeVisible();
 });
 test('YEB-FCH-33 @auth @mobile @readonly: mesa móvil mantiene la bandeja y panel sin desplazamiento lateral',async({page},t)=>{
  t.skip(t.project.name!=='mobile-chrome','Escenario visual solo mobile-chrome');
  await club(page);
  const board=page.locator('#fch4ControlBoard');
  await expect(board.locator('.ops-task-list')).toBeVisible({timeout:30000});
  await expect(board.locator('.ops-task-detail')).toBeVisible();
  const viewport=page.viewportSize();const box=await board.locator('.ops-task-workbench').boundingBox();
  expect(box).not.toBeNull();expect(box.x).toBeGreaterThanOrEqual(-1);
  expect(box.x+box.width).toBeLessThanOrEqual(viewport.width+1);
 });
});


// FCH-4/I4: authenticated read-only acceptance for workbench/list switching.
test.describe('FCH-4: consolidación responsive y listado avanzado',()=>{
 test.skip(!available('club'),'Sin credenciales Club TEST-ACCESS');
 test('YEB-FCH-34 @auth @readonly: Centro predeterminado y listado avanzado mantienen filtros y paginación',async({page},t)=>{
  desktop(t);await club(page);
  const board=page.locator('#fch4ControlBoard'),legacy=page.locator('#fch4AdvancedArea');
  await expect(board).toBeVisible({timeout:30000});await expect(legacy).toBeHidden();
  await expect(page.locator('#clubView .ops-view-switch button[data-fch4-mode="control"]')).toHaveAttribute('aria-pressed','true');
  const category=page.locator('#clubCategoryFilter');await expect(category).toBeVisible();
  const phase=page.locator('#statusFilter');await phase.selectOption('datos_validados');
  await advancedList(page);
  await expect(phase).toHaveValue('datos_validados');
  await expect(page.locator('#clubPaginationTop')).toBeVisible();
  await expect(page.locator('#adminTable tr').first()).toBeVisible({timeout:30000});
  await page.locator('#clubView .ops-view-switch button[data-fch4-mode="control"]').click();
  await expect(board).toBeVisible();await expect(legacy).toBeHidden();
  await expect(phase).toHaveValue('datos_validados');
  await expect(page.locator('#clubView .ops-view-switch button[data-fch4-mode="control"]')).toHaveAttribute('aria-pressed','true');
  await phase.selectOption('all');
 });
 test('YEB-FCH-35 @auth @mobile @readonly: móvil 390px permite consultar equipos y cambiar de vista',async({page},t)=>{
  t.skip(t.project.name!=='mobile-chrome','Cobertura visual solo mobile-chrome');
  await page.setViewportSize({width:390,height:844});await club(page);
  const board=page.locator('#fch4ControlBoard');await expect(board).toBeVisible({timeout:30000});
  await expect(board.locator('.ops-matrix-mobile')).toBeVisible();
  await expect(board.locator('.ops-task-list')).toBeVisible();
  const toolbar=page.locator('.ops-view-switch');await expect(toolbar).toBeVisible();
  const width=page.viewportSize().width;
  for(const node of [toolbar,page.locator('#clubView .ops-shared-filters'),board]){
   const box=await node.boundingBox();expect(box).not.toBeNull();
   expect(box.x).toBeGreaterThanOrEqual(-1);expect(box.x+box.width).toBeLessThanOrEqual(width+1);
  }
  await page.locator('[data-fch4-mode="list"]').click();
  await expect(page.locator('#fch4AdvancedArea')).toBeVisible();
  await page.locator('#clubView .ops-view-switch button[data-fch4-mode="control"]').click();await expect(board).toBeVisible();
 });
 test('YEB-FCH-36 @auth @readonly: tableta 768px utiliza tarjetas, escritorio 1024px matriz',async({page},t)=>{
  desktop(t);await page.setViewportSize({width:768,height:900});await club(page);
  const board=page.locator('#fch4ControlBoard');await expect(board).toBeVisible({timeout:30000});
  await expect(board.locator('.ops-matrix-mobile')).toBeVisible();
  await expect(board.locator('.ops-matrix-desktop')).toBeHidden();
  await page.setViewportSize({width:1024,height:900});
  await expect(board.locator('.ops-matrix-desktop')).toBeVisible();
  await expect(board.locator('.ops-matrix-mobile')).toBeHidden();
 });
});


// FCH-4/I5: category-first assignment, all browser cases are read-only.
// Real team writes must use the existing TEST-S authorization and RESET gates.
test.describe('FCH-4: asignaciones iniciales por categoría',()=>{
 test.skip(!available('club'),'Sin Club TEST-ACCESS autenticado');
 test('YEB-FCH-37 @auth @readonly: panel de jugadores sin equipo muestra categorías y destinos válidos',async({page},t)=>{
  desktop(t);await club(page);
  const board=page.locator('#fch4ControlBoard');
  const section=board.locator('.ops-assignment-board');
  await expect(section).toBeVisible({timeout:30000});
  await expect(section.locator('#opsAssignmentTitle')).toContainText('Asignar equipo');
  const items=section.locator('.ops-assignment-row');
  if(await items.count()){
    const first=items.first();
    await expect(first.locator('[data-ops-assign-open]')).toBeVisible();
    const select=first.locator('[data-ops-assign-select]');
    const assign=first.locator('[data-ops-assign-save]');
    await expect(assign).toBeDisabled();
    if(await select.isEnabled()&&await select.locator('option').count()>1){
      await select.selectOption({index:1});
      await expect(assign).toBeEnabled(); // Never click: no write in browser suite.
    }
  }else await expect(section.locator('.ops-empty')).toBeVisible();
 });
 test('YEB-FCH-38 @auth @readonly: categoría filtra asignaciones sin alterar equipos ni estado',async({page},t)=>{
  desktop(t);await club(page);
  const category=page.locator('#clubCategoryFilter');
  await expect(category).toBeVisible();
  const section=page.locator('#fch4ControlBoard .ops-assignment-board');
  const options=await category.locator('option').count();
  if(options>1){
    await category.selectOption({index:1});
    await expect(section).toBeVisible();
    await expect(page.locator('#clubTeamFilter')).toHaveValue('all');
    await category.selectOption('all');
  }
  await expect(section).toBeVisible();
 });
 test('YEB-FCH-39 @auth @mobile @readonly: móvil 390px permite examinar cola por categoría',async({page},t)=>{
  t.skip(t.project.name!=='mobile-chrome','Vista móvil solo mobile-chrome');
  await page.setViewportSize({width:390,height:844});await club(page);
  const section=page.locator('#fch4ControlBoard .ops-assignment-board');
  await expect(section).toBeVisible({timeout:30000});
  const box=await section.boundingBox();expect(box).not.toBeNull();
  expect(box.x).toBeGreaterThanOrEqual(-1);
  expect(box.x+box.width).toBeLessThanOrEqual(391);
  await expect(section.locator('.ops-assignment-count')).toBeVisible();
 });
});

// FCH-4/I6: one fiche, multiple concrete actions and honest distinct counts.
// All flows are read-only; the existing validation/federation RPCs are untouched.
test.describe('FCH-4: fichas afectadas y siguiente paso claro',()=>{
 test.skip(!available('club'),'Sin credenciales Club TEST-ACCESS');
 test('YEB-FCH-40 @auth @readonly: ficha agrupa pendientes y dirige a validacion real',async({page},t)=>{
  desktop(t);await club(page);
  const board=page.locator('#fch4ControlBoard');await expect(board).toBeVisible({timeout:30000});
  const family=board.locator('[data-ops-owner="waiting_any_family"]');
  await expect(family.locator('.ops-kpi__tasks')).toBeVisible();
  await expect(family).toHaveAttribute('aria-label',/fichas afectadas.*actuaciones/);
  const review=board.locator('.ops-task[data-ops-task]').filter({hasText:'Revisar datos iniciales'}).first();
  await expect(review).toBeVisible();await review.click();
  await expect(board.locator('.ops-fiche-summary')).toContainText('Pendientes de esta ficha');
  const action=board.locator('.ops-fiche-action').filter({hasText:'Revisar datos iniciales'}).first();
  await expect(action).toContainText('Validar datos personales');
  await action.locator('[data-ops-open-task]').click();
  const modal=page.locator('#adminPlayerModal');await expect(modal).toBeVisible();
  await expect(modal.locator('[data-player-panel="summary"]')).toBeVisible();
  await expect(modal.locator('#playerWorkflowSection')).toHaveClass(/ops-target-requirement/);
  await expect(modal.locator('#advanceStatus')).toBeVisible();
 });
 test('YEB-FCH-41 @auth @mobile @readonly: movil muestra fichas y pendientes sin desbordamiento',async({page},t)=>{
  t.skip(t.project.name!=='mobile-chrome','Cobertura visual solo mobile-chrome');
  await club(page);
  const board=page.locator('#fch4ControlBoard');await expect(board).toBeVisible({timeout:30000});
  await expect(board.locator('.ops-kpi__tasks').first()).toBeVisible();
  await expect(board.locator('.ops-task-list')).toBeVisible();
  const row=board.locator('[data-ops-task]').first();if(await row.count()){
    await row.click();await expect(board.locator('.ops-fiche-summary')).toBeVisible();
  }
  const width=page.viewportSize().width;
  const rect=await board.locator('.ops-task-workbench').boundingBox();
  expect(rect).not.toBeNull();expect(rect.x).toBeGreaterThanOrEqual(-1);
  expect(rect.x+rect.width).toBeLessThanOrEqual(width+1);
 });
});
