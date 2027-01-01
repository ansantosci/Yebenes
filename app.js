const APP_VERSION='96.6.103';
const DATA_VERSION='13';

const YEBENES_CONFIG=window.YEBENES_CONFIG;
const YEBENES_STORAGE_ENV=String(window.YEBENES_ENVIRONMENT||YEBENES_CONFIG?.name||'demo').trim().toLowerCase();
const ENV_STORAGE_SUFFIX=`-${YEBENES_STORAGE_ENV}`;

// V94.2.1: paginacion comun para listados principales.
const LIST_PAGE_SIZE_KEY='yebenes-list-page-size-v1';
const LIST_PAGE_SIZES=[25,50,100];
let listPageSize=Number(localStorage.getItem(LIST_PAGE_SIZE_KEY)||50);
if(!LIST_PAGE_SIZES.includes(listPageSize))listPageSize=50;
const listPages={club:1,medical:1,coaches:1,persons:1,equipmentNeeds:1,equipmentStock:1,equipmentOrders:1,equipmentPreparation:1,equipmentDeliveries:1};
function resetListPage(key){if(Object.prototype.hasOwnProperty.call(listPages,key))listPages[key]=1}
function pagedRows(key,rows){
  const total=rows.length,pages=Math.max(1,Math.ceil(total/listPageSize));
  listPages[key]=Math.min(Math.max(1,listPages[key]||1),pages);
  const start=(listPages[key]-1)*listPageSize;
  return {items:rows.slice(start,start+listPageSize),total,pages,page:listPages[key],start};
}
function paginationPageNumbers(page,pages){
  if(pages<=7)return Array.from({length:pages},(_,i)=>i+1);
  const out=[1],from=Math.max(2,page-2),to=Math.min(pages-1,page+2);
  if(from>2)out.push('…');for(let i=from;i<=to;i++)out.push(i);if(to<pages-1)out.push('…');out.push(pages);return out;
}
function listPaginationMarkup(page,pages,total,totalAll,{top=false}={}){
  const first=total?(page-1)*listPageSize+1:0,last=Math.min(page*listPageSize,total);
  const context=Number.isFinite(totalAll)&&totalAll!==total?` <span class="pagination-total">de ${totalAll} totales</span>`:'';
  const nums=paginationPageNumbers(page,pages).map(n=>n==='…'?'<span class="pagination-ellipsis">…</span>':`<button type="button" class="pagination-page${n===page?' active':''}" data-page="${n}" ${n===page?'aria-current="page"':''}>${n}</button>`).join('');
  const summary=top?`<div class="pagination-summary"><strong>${total}</strong> resultado${total===1?'':'s'}${context}</div>`:`<div class="pagination-summary">Mostrando <strong>${first}–${last}</strong> de <strong>${total}</strong>${Number.isFinite(totalAll)&&totalAll!==total?` <span class="pagination-total">(${totalAll} totales)</span>`:''}</div>`;
  const size=top?`<label>Por página <select class="pagination-size">${LIST_PAGE_SIZES.map(n=>`<option value="${n}"${n===listPageSize?' selected':''}>${n}</option>`).join('')}</select></label>`:'';
  return `${summary}<div class="pagination-actions">${size}<button type="button" class="pagination-nav prev" ${page<=1?'disabled':''}>‹ Anterior</button><div class="pagination-pages">${nums}</div><button type="button" class="pagination-nav next" ${page>=pages?'disabled':''}>Siguiente ›</button></div>`;
}
const listPaginationTransitioning={club:false,medical:false,coaches:false,persons:false};
// V94.3: frontera explicita entre refresh remoto y render local.
const listDataMetrics={club:{remoteRefreshes:0,localRenders:0},medical:{remoteRefreshes:0,localRenders:0},coaches:{remoteRefreshes:0,localRenders:0},persons:{remoteRefreshes:0,localRenders:0}};
function markListMetric(key,type){if(listDataMetrics[key]&&Object.prototype.hasOwnProperty.call(listDataMetrics[key],type))listDataMetrics[key][type]++}
function renderListPagination(key,total,totalAll,rerender){
  const bottom=$(`#${key}Pagination`),top=$(`#${key}PaginationTop`);if(!bottom&&!top)return;
  const pages=Math.max(1,Math.ceil(total/listPageSize)),page=Math.min(Math.max(1,listPages[key]||1),pages);listPages[key]=page;
  if(top)top.innerHTML=listPaginationMarkup(page,pages,total,totalAll,{top:true});
  if(bottom)bottom.innerHTML=listPaginationMarkup(page,pages,total,totalAll);
  const roots=[top,bottom].filter(Boolean);
  const setBusy=busy=>{listPaginationTransitioning[key]=busy;roots.forEach(root=>root.querySelectorAll('button,select').forEach(el=>{if(busy)el.disabled=true}))};
  const changePage=(next,source)=>{
    if(listPaginationTransitioning[key]||next===listPages[key]||next<1||next>pages)return;
    setBusy(true);listPages[key]=next;
    Promise.resolve(rerender()).finally(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
      // V94.3.1: solo el paginador inferior reposiciona al inicio del listado.
      if(source==='bottom')top?.scrollIntoView({behavior:'smooth',block:'start'});
      listPaginationTransitioning[key]=false;
    }))).catch(error=>console.error('No se pudo completar el cambio de pagina',error));
  };
  roots.forEach(root=>{
    const source=root===bottom?'bottom':'top';
    root.querySelector('.pagination-size')?.addEventListener('change',e=>{if(listPaginationTransitioning[key])return;const n=Number(e.target.value);if(!LIST_PAGE_SIZES.includes(n))return;listPageSize=n;localStorage.setItem(LIST_PAGE_SIZE_KEY,String(n));Object.keys(listPages).forEach(resetListPage);setBusy(true);Promise.resolve(rerender()).finally(()=>requestAnimationFrame(()=>{listPaginationTransitioning[key]=false})).catch(error=>console.error('No se pudo cambiar el tamano de pagina',error))});
    root.querySelector('.prev')?.addEventListener('click',()=>changePage(listPages[key]-1,source));
    root.querySelector('.next')?.addEventListener('click',()=>changePage(listPages[key]+1,source));
    root.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>changePage(Number(b.dataset.page)||1,source)));
  });
}

const YEBENES_ENVIRONMENT=String(window.YEBENES_ENVIRONMENT||'demo').toLowerCase();

// V96.6.27: feedback común. FeedbackUI posee la implementación base; ModalUI solo delega.
const FeedbackUI={
  setStatus(el,{tone='neutral',title='',message=''}={}){
    if(!el)return;
    el.className=`app-status-panel app-status-panel--${tone}`;
    el.innerHTML=`<div class="app-status-panel__icon" aria-hidden="true">${tone==='success'?'✓':tone==='danger'?'!':tone==='warning'?'!':'i'}</div><div><strong>${esc(title)}</strong>${message?`<p>${esc(message)}</p>`:''}</div>`;
  }
};

// V96.4.3: familia de componentes de ventana. Toda nueva ventana compone sobre ModalUI.
const ModalUI={
  enhance(dialog,{size='default'}={}){
    if(!dialog)return dialog;
    dialog.classList.add('app-modal');
    dialog.dataset.modalSize=size;
    const body=dialog.querySelector('.app-modal__body');
    if(body)body.classList.add('modal-ui__body');
    dialog.querySelector('.modal-head')?.classList.add('app-modal__head');
    dialog.querySelectorAll('.modal-tabs').forEach(x=>x.classList.add('app-modal__tabs'));
    dialog.querySelectorAll('.form-section-title').forEach(x=>x.classList.add('app-form-section'));
    dialog.querySelectorAll('.form-grid').forEach(x=>x.classList.add('app-form-grid'));
    dialog.querySelectorAll('.modal-actions').forEach(x=>x.classList.add('app-modal__actions'));
    return dialog;
  },
  // V96.4.11: canonical modal shell. Features provide content/actions; ModalUI owns anatomy and behavior.
  mount(dialog,{size='default',eyebrow='',title='',subtitle='',body='',actions=[],closeId='',bodyId='',bodyClass='',actionsClass=''}={}){
    if(!dialog)return null;
    dialog.className=`app-modal modal-ui-shell${dialog.classList.contains('rffm-results-modal')?' rffm-results-modal':''}`;
    dialog.dataset.modalSize=size;
    const closeButtonId=closeId?` id="${esc(closeId)}"`:'';
    const bodyAttr=bodyId?` id="${esc(bodyId)}"`:'';
    const actionHtml=(actions||[]).map(a=>{
      const cls=[a.primary?'primary':'secondary',a.className||''].filter(Boolean).join(' ');
      const id=a.id?` id="${esc(a.id)}"`:'';
      const attrs=a.attrs?` ${a.attrs}`:'';
      return `<button type="button" class="${esc(cls)}"${id}${attrs}>${esc(a.label||'Acción')}</button>`;
    }).join('');
    dialog.innerHTML=`<div class="app-modal__head"><div class="app-modal__identity"><span class="eyebrow dark">${esc(eyebrow)}</span><h2>${esc(title)}</h2>${subtitle?`<div class="meta">${esc(subtitle)}</div>`:''}</div><button type="button" class="icon-button modal-ui-close"${closeButtonId} aria-label="Cerrar">✕</button></div><div class="app-modal__body ${esc(bodyClass)}"${bodyAttr}>${body||''}</div>${actionHtml?`<div class="app-modal__actions modal-ui-actions ${esc(actionsClass)}">${actionHtml}</div>`:''}`;
    const close=()=>this.close(dialog);
    dialog.querySelector('.modal-ui-close')?.addEventListener('click',close);
    if(dialog.dataset.modalShellBound!=='1'){
      dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
      dialog.addEventListener('close',()=>{dialog.dataset.modalBusy='0';dialog.querySelectorAll('[data-was-disabled]').forEach(el=>{el.disabled=el.dataset.wasDisabled==='1';delete el.dataset.wasDisabled})});
      dialog.dataset.modalShellBound='1';
    }
    return {dialog,body:dialog.querySelector('.app-modal__body'),actions:dialog.querySelector('.app-modal__actions')};
  },
  open(dialog){if(dialog&&!dialog.open)dialog.showModal()},
  close(dialog){if(dialog?.open)dialog.close()},
  setProgress(dialog,{label='',busy=true}={}){
    if(!dialog)return;
    dialog.dataset.modalBusy=busy?'1':'0';
    const el=dialog.querySelector('[data-modal-progress]');if(el)el.textContent=label||'';
  },
  bindTabs(root,{tabSelector='[data-modal-tab]',panelSelector='[data-modal-panel]',active='active'}={}){
    if(!root)return;
    const tabs=[...root.querySelectorAll(tabSelector)],panels=[...root.querySelectorAll(panelSelector)];
    const select=key=>{tabs.forEach(t=>{const on=t.dataset.modalTab===key;t.classList.toggle(active,on);t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1});panels.forEach(p=>{p.hidden=p.dataset.modalPanel!==key})};
    if(root.dataset.modalTabsBound!=='1'){tabs.forEach(t=>t.addEventListener('click',()=>root._modalSelectTab?.(t.dataset.modalTab)));root.dataset.modalTabsBound='1'}
    root._modalSelectTab=select;
    return select;
  },
  setStatus(el,options={}){return FeedbackUI.setStatus(el,options)},

  setActionEnabled(button,enabled,reason=''){
    if(!button)return;button.disabled=!enabled;button.setAttribute('aria-disabled',String(!enabled));button.title=!enabled&&reason?reason:'';
  },
  setBusy(root,busy,{label='Procesando…'}={}){
    if(!root)return;
    root.dataset.modalBusy=busy?'1':'0';
    root.querySelectorAll('button').forEach(el=>{
      if(el.matches('[data-busy-keep]'))return;
      if(busy){el.dataset.wasDisabled=el.disabled?'1':'0';el.disabled=true}else if(el.dataset.wasDisabled==='0'){el.disabled=false;delete el.dataset.wasDisabled}else delete el.dataset.wasDisabled;
    });
    const primary=root.querySelector('[data-busy-label]');
    if(primary){if(busy){primary.dataset.idleLabel=primary.textContent;primary.textContent=label}else if(primary.dataset.idleLabel){primary.textContent=primary.dataset.idleLabel;delete primary.dataset.idleLabel}}
  }
};
function withTimeout(promise,ms,message='La operación ha tardado demasiado. Vuelve a intentarlo.'){
  let timer;const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{const e=new Error(message);e.code='TIMEOUT';reject(e)},ms)});
  return Promise.race([Promise.resolve(promise).finally(()=>clearTimeout(timer)),timeout]);
}

function renderEnvironmentBadge(){
  const badge=document.getElementById('environmentBadge');
  if(!badge)return;
  const label=String(YEBENES_CONFIG?.name||YEBENES_ENVIRONMENT||'ENTORNO').toUpperCase();
  badge.textContent=`${label} · v${APP_VERSION}`;
  badge.dataset.environment=YEBENES_ENVIRONMENT;
  badge.setAttribute('aria-label',`Entorno ${label}, version ${APP_VERSION}. Pulsa cinco veces para activar herramientas de soporte.`);
}

const SUPPORT_MODE_KEY='yebenes_support_mode';
let supportBadgeClicks=0;
let supportBadgeTimer=null;
function setSupportMode(enabled){
  if(enabled)sessionStorage.setItem(SUPPORT_MODE_KEY,'1');
  else sessionStorage.removeItem(SUPPORT_MODE_KEY);
  document.querySelectorAll('.support-tool').forEach(el=>el.classList.toggle('hidden',!enabled));
}
function initHiddenSupportMode(){
  setSupportMode(sessionStorage.getItem(SUPPORT_MODE_KEY)==='1');
  const badge=document.getElementById('environmentBadge');
  if(!badge)return;
  badge.addEventListener('click',()=>{
    supportBadgeClicks+=1;
    clearTimeout(supportBadgeTimer);
    supportBadgeTimer=setTimeout(()=>{supportBadgeClicks=0},3000);
    if(supportBadgeClicks>=5){
      supportBadgeClicks=0;
      clearTimeout(supportBadgeTimer);
      const next=sessionStorage.getItem(SUPPORT_MODE_KEY)!=='1';
      setSupportMode(next);
      showAppMessage(next?'Modo soporte activado temporalmente.':'Modo soporte desactivado.');
    }
  });
}

if(!YEBENES_CONFIG){
  throw new Error('No se ha cargado la configuracion del entorno Yebenes.');
}

const SUPABASE_URL=YEBENES_CONFIG.supabaseUrl;
const SUPABASE_PUBLISHABLE_KEY=YEBENES_CONFIG.supabasePublishableKey;
const SUPABASE_PROJECT_REF=(()=>{try{return new URL(SUPABASE_URL).hostname.split('.')[0]||''}catch{return ''}})();
const LEGACY_SUPABASE_AUTH_STORAGE_KEY=SUPABASE_PROJECT_REF?`sb-${SUPABASE_PROJECT_REF}-auth-token`:'';
const SUPABASE_AUTH_STORAGE_KEY=`yebenes-${YEBENES_STORAGE_ENV}-auth-token`;
// V96.4.26: each web environment owns an independent Auth storage key. DEVELOP and TEST
// share a Supabase project but must not refresh/revalidate each other through localStorage.
try{
  if(!localStorage.getItem(SUPABASE_AUTH_STORAGE_KEY)&&LEGACY_SUPABASE_AUTH_STORAGE_KEY){
    const legacySession=localStorage.getItem(LEGACY_SUPABASE_AUTH_STORAGE_KEY);
    if(legacySession)localStorage.setItem(SUPABASE_AUTH_STORAGE_KEY,legacySession);
  }
}catch{}

const sb=window.supabase?.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  {
    auth:{
      storageKey:SUPABASE_AUTH_STORAGE_KEY,
      persistSession:true,
      autoRefreshToken:true,
      detectSessionInUrl:true
    }
  }
);
// Legacy role aliases remain temporarily for routing/presentation only. Authorization never uses them as permission keys.
const DB_ROLE_TO_APP={administrador:'admin',club:'club',entrenador:'coach',tutor:'family',jugador:'player'};
function activeProfileForRole(role=currentRole){
  return currentUser?.profiles?.find(profile=>profile.legacyRole===role)||null;
}
function activeCanonicalRoleCode(role=currentRole){
  return activeProfileForRole(role)?.roleCode||null;
}
function capabilitiesForRole(role=currentRole){
  const roleCode=activeCanonicalRoleCode(role);
  return new Set(roleCode?(currentUser?.capabilitiesByRole?.[roleCode]||[]):[]);
}
function can(capability,role=currentRole){return capabilitiesForRole(role).has(capability)}
function canAny(...capabilities){const owned=capabilitiesForRole();return capabilities.some(c=>owned.has(c))}
function elementCapabilityAllowed(el){const raw=String(el?.dataset?.capabilityAny||'').trim();return !raw||raw.split(/\s+/).some(capability=>can(capability))}
const DEFAULT_VISUAL_THEME={
  nombre_club:'C.D. Los Yebenes San Bruno',
  logo_url:'assets/club-shield.png?v=96.6.78',
  color_primario:'#d20f32',color_primario_oscuro:'#9d0b26',color_acento:'#f5c542',
  color_secundario:'#0069a8',color_secundario_oscuro:'#004f82',
  color_fondo:'#f4f7fb',color_tarjeta:'#ffffff',color_texto:'#17233b',
  lema_cabecera:'De Madrid al cielo',mostrar_lema:true
};
let visualTheme={...DEFAULT_VISUAL_THEME};
let clubSponsors=[];
async function loadVisualTheme(){
  if(!sb)return visualTheme;
  try{
    const {data,error}=await sb.from('configuracion_visual_club').select('nombre_club,logo_url,color_primario,color_primario_oscuro,color_acento,color_secundario,color_secundario_oscuro,color_fondo,color_tarjeta,color_texto,lema_cabecera,mostrar_lema').eq('id',1).maybeSingle();
    if(!error&&data){
      visualTheme={...visualTheme,...data};
      // El valor historico del tema apunta al antiguo escudo externo: usar la copia oficial local.
      if(visualTheme.logo_url==='https://losyebenessanbruno.es/wp-content/uploads/2023/03/cvncvn.png')visualTheme.logo_url=DEFAULT_VISUAL_THEME.logo_url;
    }
  }catch(err){console.warn('Tema visual remoto no disponible',err)}
  const root=document.documentElement;
  root.style.setProperty('--red',visualTheme.color_primario||DEFAULT_VISUAL_THEME.color_primario);
  root.style.setProperty('--red-dark',visualTheme.color_primario_oscuro||DEFAULT_VISUAL_THEME.color_primario_oscuro);
  root.style.setProperty('--yellow',visualTheme.color_acento||DEFAULT_VISUAL_THEME.color_acento);
  root.style.setProperty('--blue',visualTheme.color_secundario||DEFAULT_VISUAL_THEME.color_secundario);
  root.style.setProperty('--blue-dark',visualTheme.color_secundario_oscuro||DEFAULT_VISUAL_THEME.color_secundario_oscuro);
  root.style.setProperty('--bg',visualTheme.color_fondo||DEFAULT_VISUAL_THEME.color_fondo);
  root.style.setProperty('--card',visualTheme.color_tarjeta||DEFAULT_VISUAL_THEME.color_tarjeta);
  root.style.setProperty('--ink',visualTheme.color_texto||DEFAULT_VISUAL_THEME.color_texto);
  document.querySelectorAll('.auth-brand img,.brand-mark img').forEach(img=>{img.src=visualTheme.logo_url;img.alt=`Escudo ${visualTheme.nombre_club}`});
  document.querySelectorAll('.auth-brand strong,.club-name').forEach(el=>el.textContent=visualTheme.nombre_club);
  const motto=$('#clubMotto');if(motto){motto.textContent=visualTheme.lema_cabecera||'';motto.parentElement.classList.toggle('hidden',visualTheme.mostrar_lema===false||!visualTheme.lema_cabecera)}
  const themeMeta=document.querySelector('meta[name="theme-color"]');if(themeMeta)themeMeta.setAttribute('content',visualTheme.color_primario);
  document.title=`${visualTheme.nombre_club} · Gestión de inscripciones`;
  return visualTheme;
}
async function loadClubSponsors(){
  if(!sb)return [];
  try{
    const {data,error}=await sb.from('patrocinadores_club').select('id,nombre,logo_url,url,orden,activo').eq('activo',true).order('orden',{ascending:true}).order('nombre',{ascending:true});
    if(error){console.warn('Patrocinadores no disponibles',error.message||error);clubSponsors=[]}else clubSponsors=data||[];
  }catch(err){console.warn('Patrocinadores no disponibles',err);clubSponsors=[]}
  renderClubSponsors();return clubSponsors;
}
function renderClubSponsors(){
  const strip=$('#sponsorsStrip'),list=$('#sponsorsList');if(!strip||!list)return;
  if(!clubSponsors.length){strip.classList.add('hidden');list.innerHTML='';return}
  strip.classList.remove('hidden');
  list.innerHTML=clubSponsors.map(x=>{const body=x.logo_url?`<img src="${esc(x.logo_url)}" alt="${esc(x.nombre)}" loading="lazy" />`:`<span>${esc(x.nombre)}</span>`;return x.url?`<a class="sponsor-item" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(x.nombre)}">${body}</a>`:`<div class="sponsor-item">${body}</div>`}).join('');
  const season=$('#sponsorsSeasonLabel'),authSeason=$('#authSeasonLabel');if(season&&authSeason)season.textContent=authSeason.textContent||'2026/2027';
}

let sponsorAdminRows=[];
let sponsorDragId='';
const SPONSOR_BUCKET='patrocinadores';
function sponsorStoragePathFromUrl(url=''){
  try{const marker=`/storage/v1/object/public/${SPONSOR_BUCKET}/`;const i=String(url).indexOf(marker);return i>=0?decodeURIComponent(String(url).slice(i+marker.length)):''}catch{return ''}
}
function sponsorSafeFileName(name='logo'){
  return String(name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^-+|-+$/g,'').slice(-100)||'logo';
}
async function uploadSponsorLogo(sponsorId,file){
  if(!file)return null;
  if(file.size>2097152)throw new Error('El logo supera el máximo de 2 MB.');
  if(!['image/png','image/jpeg','image/webp','image/svg+xml'].includes(file.type))throw new Error('Formato de logo no permitido. Usa PNG, JPG, WEBP o SVG.');
  const path=`${sponsorId}/${Date.now()}-${sponsorSafeFileName(file.name)}`;
  const {error}=await sb.storage.from(SPONSOR_BUCKET).upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type});
  if(error)throw error;
  const {data}=sb.storage.from(SPONSOR_BUCKET).getPublicUrl(path);
  return {path,url:data?.publicUrl||''};
}
async function removeSponsorLogoByUrl(url=''){
  const path=sponsorStoragePathFromUrl(url);if(!path)return;
  const {error}=await sb.storage.from(SPONSOR_BUCKET).remove([path]);
  if(error)console.warn('No se pudo retirar el logo anterior',error.message||error);
}
async function loadSponsorAdmin(){
  if(!sb||!can('sponsors.manage'))return [];
  const {data,error}=await sb.from('patrocinadores_club').select('id,nombre,logo_url,url,orden,activo,created_at,updated_at').order('orden',{ascending:true}).order('nombre',{ascending:true});
  if(error)throw error;sponsorAdminRows=data||[];renderSponsorAdmin();return sponsorAdminRows;
}
function renderSponsorAdmin(){
  const root=$('#sponsorAdminList');if(!root)return;
  if(!sponsorAdminRows.length){root.innerHTML='<div class="empty-card">Todavía no hay patrocinadores configurados. Añade el primero para activar la franja pública.</div>';return}
  root.innerHTML='<div class="sponsor-sort-help">Arrastra los patrocinadores para cambiar su posición o utiliza las flechas.</div>'+sponsorAdminRows.map((x,i)=>`<article class="sponsor-admin-card ${x.activo?'':'inactive'}" draggable="true" data-sponsor-id="${esc(x.id)}"><div class="sponsor-drag-handle" title="Arrastrar para ordenar" aria-hidden="true">☰</div><div class="sponsor-admin-logo">${x.logo_url?`<img src="${esc(x.logo_url)}" alt="${esc(x.nombre)}" loading="lazy" />`:'<span>Sin logo</span>'}</div><div class="sponsor-admin-body"><div class="row"><div><h3>${esc(x.nombre)}</h3><div class="meta">Posición ${i+1}${x.url?` · <a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Abrir web</a>`:''}</div></div><span class="status ${x.activo?'complete':'returned'}">${x.activo?'Activo':'Inactivo'}</span></div><div class="sponsor-admin-actions"><button type="button" class="secondary small sponsor-up" data-id="${esc(x.id)}" ${i===0?'disabled':''} aria-label="Mover ${esc(x.nombre)} hacia arriba">↑</button><button type="button" class="secondary small sponsor-down" data-id="${esc(x.id)}" ${i===sponsorAdminRows.length-1?'disabled':''} aria-label="Mover ${esc(x.nombre)} hacia abajo">↓</button><button type="button" class="secondary small sponsor-edit" data-id="${esc(x.id)}">Editar</button><button type="button" class="secondary small sponsor-toggle" data-id="${esc(x.id)}">${x.activo?'Desactivar':'Activar'}</button><button type="button" class="danger small sponsor-delete" data-id="${esc(x.id)}">Eliminar</button></div></div></article>`).join('');
  root.querySelectorAll('.sponsor-edit').forEach(b=>b.onclick=()=>openSponsorEditor(b.dataset.id));
  root.querySelectorAll('.sponsor-toggle').forEach(b=>b.onclick=()=>toggleSponsor(b.dataset.id));
  root.querySelectorAll('.sponsor-delete').forEach(b=>b.onclick=()=>deleteSponsor(b.dataset.id));
  root.querySelectorAll('.sponsor-up').forEach(b=>b.onclick=()=>moveSponsor(b.dataset.id,-1));
  root.querySelectorAll('.sponsor-down').forEach(b=>b.onclick=()=>moveSponsor(b.dataset.id,1));
  root.querySelectorAll('.sponsor-admin-card').forEach(card=>{
    card.ondragstart=e=>{sponsorDragId=card.dataset.sponsorId;card.classList.add('dragging');e.dataTransfer.effectAllowed='move'};
    card.ondragend=()=>{sponsorDragId='';card.classList.remove('dragging');root.querySelectorAll('.drag-over').forEach(x=>x.classList.remove('drag-over'))};
    card.ondragover=e=>{if(sponsorDragId&&sponsorDragId!==card.dataset.sponsorId){e.preventDefault();card.classList.add('drag-over');e.dataTransfer.dropEffect='move'}};
    card.ondragleave=()=>card.classList.remove('drag-over');
    card.ondrop=async e=>{e.preventDefault();card.classList.remove('drag-over');if(!sponsorDragId||sponsorDragId===card.dataset.sponsorId)return;await reorderSponsorBefore(sponsorDragId,card.dataset.sponsorId)};
  });
}
async function persistSponsorOrder(rows){
  if(!can('sponsors.manage'))return;
  for(let i=0;i<rows.length;i++){const {error}=await sb.from('patrocinadores_club').update({orden:i+1,updated_at:new Date().toISOString()}).eq('id',rows[i].id);if(error)throw error}
  sponsorAdminRows=rows.map((x,i)=>({...x,orden:i+1}));renderSponsorAdmin();await loadClubSponsors();
}
async function moveSponsor(id,delta){
  if(!can('sponsors.manage'))return;
  const rows=[...sponsorAdminRows],i=rows.findIndex(x=>x.id===id),j=i+delta;if(i<0||j<0||j>=rows.length)return;[rows[i],rows[j]]=[rows[j],rows[i]];try{await persistSponsorOrder(rows)}catch(err){console.error('Reordenar patrocinadores',err);showAppMessage(`No se ha podido cambiar el orden: ${err.message||err}`);await loadSponsorAdmin()}
}
async function reorderSponsorBefore(sourceId,targetId){
  if(!can('sponsors.manage'))return;
  const rows=[...sponsorAdminRows],from=rows.findIndex(x=>x.id===sourceId),to=rows.findIndex(x=>x.id===targetId);if(from<0||to<0)return;const [moved]=rows.splice(from,1);rows.splice(to>from?to-1:to,0,moved);try{await persistSponsorOrder(rows)}catch(err){console.error('Reordenar patrocinadores',err);showAppMessage(`No se ha podido cambiar el orden: ${err.message||err}`);await loadSponsorAdmin()}
}
function openSponsorEditor(id=''){
  if(!can('sponsors.manage'))return;
  const f=$('#sponsorForm');if(!f)return;const row=sponsorAdminRows.find(x=>x.id===id);f.reset();f.elements.id.value=row?.id||'';f.elements.nombre.value=row?.nombre||'';f.elements.logo_url.value=row?.logo_url||'';f.elements.url.value=row?.url||'';f.elements.activo.value=String(row?.activo??true);$('#sponsorModalTitle').textContent=row?'Editar patrocinador':'Nuevo patrocinador';updateSponsorPreview();$('#sponsorModal').showModal();
}
function updateSponsorPreview(){
  const f=$('#sponsorForm'),box=$('#sponsorLogoPreview');if(!f||!box)return;const file=f.elements.logo_file?.files?.[0],current=String(f.elements.logo_url.value||'').trim(),name=String(f.elements.nombre.value||'Patrocinador').trim();
  if(file){const src=URL.createObjectURL(file);box.innerHTML=`<img src="${src}" alt="${esc(name)}" /><span>${esc(file.name)}</span>`;return}
  box.innerHTML=current?`<img src="${esc(current)}" alt="${esc(name)}" /><span>Logo actual</span>`:'<span>Selecciona una imagen para ver la vista previa</span>';
}
async function saveSponsor(form){
  if(!can('sponsors.manage'))return;
  const fd=new FormData(form),id=String(fd.get('id')||''),existing=sponsorAdminRows.find(x=>x.id===id),file=form.elements.logo_file?.files?.[0]||null;
  const base={nombre:String(fd.get('nombre')||'').trim(),url:String(fd.get('url')||'').trim()||null,activo:String(fd.get('activo'))==='true',updated_at:new Date().toISOString()};if(!base.nombre)return;
  if(!existing&&!file)throw new Error('Selecciona el logo del patrocinador.');
  let sponsorId=id,created=false,newUpload=null;
  if(!existing){const nextOrder=sponsorAdminRows.length+1;const {data,error}=await sb.from('patrocinadores_club').insert({...base,logo_url:null,orden:nextOrder}).select('id').single();if(error)throw error;sponsorId=data.id;created=true}
  try{
    if(file)newUpload=await uploadSponsorLogo(sponsorId,file);
    const payload={...base};if(newUpload?.url)payload.logo_url=newUpload.url;
    const {error}=await sb.from('patrocinadores_club').update(payload).eq('id',sponsorId);if(error)throw error;
    if(newUpload?.url&&existing?.logo_url&&existing.logo_url!==newUpload.url)await removeSponsorLogoByUrl(existing.logo_url);
  }catch(err){if(newUpload?.url)await removeSponsorLogoByUrl(newUpload.url);if(created)await sb.from('patrocinadores_club').delete().eq('id',sponsorId);throw err}
  $('#sponsorModal').close();await loadSponsorAdmin();await loadClubSponsors();
}
async function toggleSponsor(id){if(!can('sponsors.manage'))return;const row=sponsorAdminRows.find(x=>x.id===id);if(!row)return;const {error}=await sb.from('patrocinadores_club').update({activo:!row.activo,updated_at:new Date().toISOString()}).eq('id',id);if(error){showAppMessage(`No se ha podido cambiar el estado: ${error.message||error}`);return}await loadSponsorAdmin();await loadClubSponsors()}
async function deleteSponsor(id){if(!can('sponsors.manage'))return;const row=sponsorAdminRows.find(x=>x.id===id);if(!row||!await showAppConfirm({message:`¿Eliminar el patrocinador ${row.nombre}?`,tone:'warning'}))return;const {error}=await sb.from('patrocinadores_club').delete().eq('id',id);if(error){showAppMessage(`No se ha podido eliminar: ${error.message||error}`);return}await removeSponsorLogoByUrl(row.logo_url);const remaining=sponsorAdminRows.filter(x=>x.id!==id);try{await persistSponsorOrder(remaining)}catch{await loadSponsorAdmin();await loadClubSponsors()}}

// Configuración operativa de medios de cobro manual.
// El modelo de datos no se modifica: se conservan capacidades técnicas para futuras formas de pago,
// pero en producción actual solo está habilitado el registro manual en efectivo.
const PAYMENT_FEATURES={
  manualMethods:[
    {value:'efectivo',label:'Efectivo',enabled:true},
    {value:'otro',label:'Otro medio',enabled:false}
  ],
  cluberImportEnabled:false,
  cardPaymentsEnabled:false
};

const K={
  users:`yebenes-users-v${DATA_VERSION}`,session:`yebenes-session-v${DATA_VERSION}`,players:`yebenes-players-v${DATA_VERSION}`,
  seasons:`yebenes-seasons-v${DATA_VERSION}`,categories:`yebenes-categories-v${DATA_VERSION}`,teams:`yebenes-teams-v${DATA_VERSION}`,
  inscriptions:`yebenes-inscriptions-v${DATA_VERSION}`,reps:`yebenes-representations-v${DATA_VERSION}`,playerTeams:`yebenes-player-teams-v${DATA_VERSION}`,
  medicals:`yebenes-medicals-v${DATA_VERSION}`,coaches:`yebenes-coaches-v${DATA_VERSION}`,statusHistory:`yebenes-status-history-v${DATA_VERSION}`,
  audit:`yebenes-audit-v${DATA_VERSION}`,currentSeason:`yebenes-current-season-v${DATA_VERSION}`,sessionRole:`yebenes-session-role-v${DATA_VERSION}${ENV_STORAGE_SUFFIX}`,persons:'yebenes-persons-v1',authLastActivity:`yebenes-auth-last-activity-v1${ENV_STORAGE_SUFFIX}`,authSessionStarted:`yebenes-auth-session-started-v1${ENV_STORAGE_SUFFIX}`,authDiag:`yebenes-auth-diagnostic-v1${ENV_STORAGE_SUFFIX}`,navResume:`yebenes-navigation-resume-v1${ENV_STORAGE_SUFFIX}`,navLive:`yebenes-navigation-live-v1${ENV_STORAGE_SUFFIX}`,telemetryDevice:'yebenes-telemetry-device-v1',contextSeason:`yebenes-context-season-v1${ENV_STORAGE_SUFFIX}`
};
const LEGACY={users:'yebenes-users-v6',players:'yebenes-players-v6',coaches:'yebenes-coaches-v8',teams:'yebenes-teams-v8'};
const V12={users:'yebenes-users-v12',players:'yebenes-players-v12',seasons:'yebenes-seasons-v12',categories:'yebenes-categories-v12',teams:'yebenes-teams-v12',inscriptions:'yebenes-inscriptions-v12',reps:'yebenes-representations-v12',playerTeams:'yebenes-player-teams-v12',medicals:'yebenes-medicals-v12',coaches:'yebenes-coaches-v12',statusHistory:'yebenes-status-history-v12',audit:'yebenes-audit-v12',currentSeason:'yebenes-current-season-v12'};
const V11={users:'yebenes-users-v11',players:'yebenes-players-v11',seasons:'yebenes-seasons-v11',categories:'yebenes-categories-v11',teams:'yebenes-teams-v11',inscriptions:'yebenes-inscriptions-v11',reps:'yebenes-representations-v11',playerTeams:'yebenes-player-teams-v11',medicals:'yebenes-medicals-v11',coaches:'yebenes-coaches-v11',statusHistory:'yebenes-status-history-v11',audit:'yebenes-audit-v11',currentSeason:'yebenes-current-season-v11'};
const WORKFLOW=[
  {key:'review',label:'Pendiente de revisión inicial',federation:'Pendiente de revisión'},
  {key:'initial_ok',label:'Inscripción inicial validada',federation:'Inscripción validada'},
  {key:'medical',label:'Pendiente de reconocimiento médico',federation:'Pendiente de RRMM'},
  {key:'ready',label:'Listo para federar',federation:'Listo para federar'},
  {key:'federated',label:'Ficha tramitada',federation:'Ficha tramitada'}
];
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const AUTH_DIAG_MAX=160;
const REMOTE_TELEMETRY_EVENTS=new Set(['DIAGNOSTIC_BOOT_STORAGE','AUTH_STATE_SIGNED_IN','AUTH_STATE_TOKEN_REFRESHED','AUTH_STATE_SIGNED_OUT','SIGNOUT_REQUESTED','SIGNOUT_COMPLETED','SIGNOUT_THROWN','PAGEHIDE','VISIBILITY_HIDDEN','AUTH_TOKEN_STORAGE_APPEARED','AUTH_TOKEN_STORAGE_DISAPPEARED','RESTORE_NO_SESSION','LOGIN_SUCCESS']);
function telemetryDeviceId(){
  try{
    let id=localStorage.getItem(K.telemetryDevice);
    if(!id){id=crypto.randomUUID();localStorage.setItem(K.telemetryDevice,id)}
    return id;
  }catch{return null}
}
function remoteSessionTelemetry(event,detail={}){
  if(!sb||!REMOTE_TELEMETRY_EVENTS.has(event))return;
  const deviceId=telemetryDeviceId();if(!deviceId)return;
  const safe={reason:detail?.reason||null,hidden_ms:Number.isFinite(detail?.hidden_ms)?detail.hidden_ms:null,persisted:typeof detail?.persisted==='boolean'?detail.persisted:null};
  Promise.resolve(sb.rpc('registrar_telemetria_sesion',{p_device_id:deviceId,p_event:event,p_app_version:APP_VERSION,p_auth_token_present:authTokenStoragePresent(),p_visibility:document.visibilityState,p_online:navigator.onLine,p_metadata:safe})).then(({error})=>{if(error)console.warn('Telemetría de sesión no disponible',error.message||error)}).catch(()=>{});
}
function authStorageAreaSummary(areaName,storage){
  try{
    const all_keys=[],relevant=[];
    for(let i=0;i<storage.length;i++){
      const k=storage.key(i)||'';
      all_keys.push(k);
      if(k.startsWith('sb-')||/auth|session|token/i.test(k))relevant.push({key:k,length:String(storage.getItem(k)||'').length});
    }
    all_keys.sort((a,b)=>a.localeCompare(b));
    return {area:areaName,total_keys:storage.length,all_keys,count:relevant.length,keys:relevant};
  }catch(err){return {area:areaName,error:String(err?.message||err)}}
}
function authStorageSummary(){
  return {
    local:authStorageAreaSummary('localStorage',localStorage),
    session:authStorageAreaSummary('sessionStorage',sessionStorage)
  };
}
function authEnvironmentSummary(){
  const href=(()=>{try{const u=new URL(location.href);u.search='';u.hash='';return u.href}catch{return String(location.origin||'')+String(location.pathname||'')}})();
  return {origin:location.origin,href,referrer:document.referrer||'',standalone:Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches||navigator.standalone===true)};
}
async function authPersistenceSummary(){
  try{return {supported:Boolean(navigator.storage?.persisted),persisted:navigator.storage?.persisted?await navigator.storage.persisted():null}}catch(err){return {supported:Boolean(navigator.storage?.persisted),error:String(err?.message||err)}}
}
function authSessionSummary(session){
  if(!session)return {present:false};
  return {present:true,expires_at:session.expires_at||null,expires_in_s:session.expires_at?session.expires_at-Math.floor(Date.now()/1000):null,has_refresh_token:Boolean(session.refresh_token),user_present:Boolean(session.user)};
}
function authDiag(event,detail={}){
  try{
    const list=JSON.parse(localStorage.getItem(K.authDiag)||'[]');
    list.push({at:new Date().toISOString(),event,version:APP_VERSION,visibility:document.visibilityState,online:navigator.onLine,...detail});
    localStorage.setItem(K.authDiag,JSON.stringify(list.slice(-AUTH_DIAG_MAX)));
  }catch{}
  remoteSessionTelemetry(event,detail);
}
function authTokenStoragePresent(){
  try{return Boolean(localStorage.getItem(SUPABASE_AUTH_STORAGE_KEY))}catch{return false}
}
async function tracedSignOut(reason,options){
  authDiag('SIGNOUT_REQUESTED',{reason:reason||'unspecified',options:options||null,token_present_before:authTokenStoragePresent(),storage:authStorageSummary()});
  try{
    const result=await sb.auth.signOut(options);
    authDiag('SIGNOUT_COMPLETED',{reason:reason||'unspecified',error:result?.error?String(result.error.message||result.error):null,token_present_after:authTokenStoragePresent(),storage:authStorageSummary()});
    return result;
  }catch(err){authDiag('SIGNOUT_THROWN',{reason:reason||'unspecified',error:String(err?.message||err),token_present_after:authTokenStoragePresent(),storage:authStorageSummary()});throw err}
}
function authDiagText(){
  let list=[];try{list=JSON.parse(localStorage.getItem(K.authDiag)||'[]')}catch{}
  return JSON.stringify({generated_at:new Date().toISOString(),version:APP_VERSION,user_agent:navigator.userAgent,environment:authEnvironmentSummary(),storage:authStorageSummary(),list_data_metrics:listDataMetrics,events:list},null,2);
}
async function openAuthDiagnostic(){
  const d=$('#authDiagnosticModal'),out=$('#authDiagnosticOutput');if(!d||!out)return;
  let live={present:false},error=null;
  try{if(sb){const r=await sb.auth.getSession();error=r.error?String(r.error.message||r.error):null;live=authSessionSummary(r.data?.session)}}catch(err){error=String(err?.message||err)}
  const persistence=await authPersistenceSummary();authDiag('DIAGNOSTIC_OPENED',{live_session:live,error,environment:authEnvironmentSummary(),persistence,storage:authStorageSummary()});out.value=authDiagText();d.showModal();
}

authDiag('DIAGNOSTIC_BOOT_STORAGE',{environment:authEnvironmentSummary(),storage:authStorageSummary()});

// V51: acceso documental robusto. Se registra al principio para que no dependa
// de la inicialización posterior de controles legacy o de rerenders de Familia.
document.addEventListener('click',e=>{
  const button=e.target.closest?.('.manage-docs, .manage-docs-summary');
  if(!button)return;
  e.preventDefault();
  e.stopPropagation();
  const playerId=button.dataset.id;
  if(playerId&&typeof openDocumentManager==='function') openDocumentManager(playerId);
},true);
const esc=(s='')=>String(s).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
function normalizedEmailValue(v){return String(v||'').trim().toLowerCase()}
function validateRepeatedEmail(primary,confirm,{required=false}={}){const a=normalizedEmailValue(primary),b=normalizedEmailValue(confirm);if(required&&!a)return 'Indica un correo electrónico.';if(!a&&!b)return '';if(!b)return 'Repite el correo electrónico para verificarlo.';if(a!==b)return 'Los correos electrónicos no coinciden. Escríbelos de nuevo.';return ''}
function blockPasteOnEmailConfirm(root=document){root.querySelectorAll('[data-email-confirm]').forEach(input=>{if(input.dataset.noPasteBound==='1')return;input.dataset.noPasteBound='1';['paste','drop'].forEach(evt=>input.addEventListener(evt,e=>e.preventDefault()))})}

const readJSON=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const writeJSON=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const isoToday=()=>new Date().toISOString().slice(0,10);
const parseDate=v=>{
  if(!v)return null;
  const raw=String(v).trim();
  let d=null;
  if(/^\d{4}-\d{2}-\d{2}$/.test(raw)){const [y,m,day]=raw.split('-').map(Number);d=new Date(y,m-1,day)}
  else d=new Date(raw);
  return Number.isNaN(d.getTime())?null:d;
};
const fmt=v=>{const d=parseDate(v);return d?new Intl.DateTimeFormat('es-ES').format(d):'—'};
const addYears=(v,n)=>{const d=parseDate(v);if(!d)return '';d.setFullYear(d.getFullYear()+n);return d.toISOString().slice(0,10)};
const addMonths=(v,n)=>{const m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m)return '';const y=Number(m[1]),mo=Number(m[2])-1,day=Number(m[3]);const base=new Date(y,mo+n,1,12,0,0);const last=new Date(base.getFullYear(),base.getMonth()+1,0,12,0,0).getDate();const d=Math.min(day,last);return `${base.getFullYear()}-${String(base.getMonth()+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`};
const dayDiff=(a,b)=>Math.ceil((parseDate(b)-parseDate(a))/86400000);
const ROLE_LABELS={admin:'Administrador',club:'Usuario del club',coach:'Entrenador',family:'Tutor / Familia',player:'Jugador'};
const roleLabel=r=>ROLE_LABELS[r]||r;
const normalizeUser=u=>{if(!u)return u;u.roles=u.source==='supabase'?(Array.isArray(u.roles)?[...new Set(u.roles)]:[]):(Array.isArray(u.roles)&&u.roles.length?[...new Set(u.roles)]:[u.role||'family']);return u};
const normText=v=>String(v||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');
const normDni=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const SPANISH_ID_LETTERS='TRWAGMYFPDXBNJZSQVHLCKE';
function validateSpanishIdentity(type,value,{required=false}={}){
  const t=String(type||'').toLowerCase(),v=normDni(value);
  if(!v)return required?'Indica el DNI/NIE.':'';
  if(!['dni','nie'].includes(t))return '';
  let numberText='',letter='';
  if(t==='dni'){
    if(!/^\d{8}[A-Z]$/.test(v))return 'DNI no válido. Debe tener 8 cifras y una letra.';
    numberText=v.slice(0,8);letter=v.slice(-1);
  }else{
    if(!/^[XYZ]\d{7}[A-Z]$/.test(v))return 'NIE no válido. Debe comenzar por X, Y o Z, seguido de 7 cifras y una letra.';
    const prefix={X:'0',Y:'1',Z:'2'}[v[0]];numberText=prefix+v.slice(1,8);letter=v.slice(-1);
  }
  const expected=SPANISH_ID_LETTERS[Number(numberText)%23];
  if(letter!==expected)return `${t==='dni'?'DNI':'NIE'} no válido: la letra no corresponde al número.`;
  return '';
}
function bindSpanishIdentityValidation(root=document){
  const pairs=[['tutorDocumentType','tutorDni'],['selfDocumentType','selfDni'],['childDocumentType','dni']];
  pairs.forEach(([typeName,numName])=>{
    const type=root.querySelector(`[name="${typeName}"]`),input=root.querySelector(`[name="${numName}"]`);if(!type||!input||input.dataset.spanishIdBound==='1')return;
    input.dataset.spanishIdBound='1';
    const check=()=>{const err=validateSpanishIdentity(type.value,input.value,{required:input.required});input.setCustomValidity(err)};
    input.addEventListener('input',()=>{input.value=normDni(input.value);check()});input.addEventListener('blur',check);type.addEventListener('change',check);
  });
}

const personForUser=id=>persons.find(p=>p.id===users.find(u=>u.id===id)?.personId);
const personForPlayer=id=>persons.find(p=>p.id===players.find(x=>x.id===id)?.personId);
function ensurePersons(){
  persons=readJSON(K.persons,[]);
  const byId=new Map(persons.map(p=>[p.id,p]));
  const make=(name,email='',dni='')=>{const x={id:uid('person'),name:name||'Persona',email:String(email||'').toLowerCase(),dni:normDni(dni),createdAt:isoToday(),mergedFrom:[]};persons.push(x);byId.set(x.id,x);return x};
  users.forEach(u=>{if(u.personId&&byId.has(u.personId))return;let x=null;if(u.playerId){const pl=players.find(p=>p.id===u.playerId);if(pl?.personId&&byId.has(pl.personId))x=byId.get(pl.personId)}if(!x&&u.email)x=persons.find(p=>p.email&&p.email===String(u.email).toLowerCase());if(!x)x=make(u.name,u.email,u.dni||'');if(!x.dni&&u.dni)x.dni=normDni(u.dni);u.personId=x.id});
  players.forEach(pl=>{if(pl.personId&&byId.has(pl.personId))return;let x=null;const linked=users.find(u=>u.playerId===pl.id);if(linked?.personId)x=byId.get(linked.personId);if(!x&&pl.dni)x=persons.find(p=>p.dni&&p.dni===normDni(pl.dni));if(!x)x=make(pl.name,'',pl.dni);pl.personId=x.id});
  persons.forEach(p=>{const us=users.filter(u=>u.personId===p.id),ps=players.filter(x=>x.personId===p.id);p.name=us[0]?.name||ps[0]?.name||p.name;p.email=us[0]?.email||p.email||'';p.dni=normDni(ps.find(x=>x.dni)?.dni||p.dni||'')});
  saveUsers();savePlayers();writeJSON(K.persons,persons);
}
function personSignals(p){const us=users.filter(u=>u.personId===p.id),ps=players.filter(x=>x.personId===p.id);return{emails:[...new Set(us.flatMap(u=>[u.email,...(u.emailAliases||[])]).filter(Boolean).map(x=>String(x).toLowerCase()))],dnis:[...new Set([normDni(p.dni),...ps.map(x=>normDni(x.dni))].filter(Boolean))],nameBirth:[...new Set(ps.filter(x=>x.birth).map(x=>`${normText(x.name)}|${x.birth}`))]}}
function duplicatePairs(){const out=[];for(let i=0;i<persons.length;i++)for(let j=i+1;j<persons.length;j++){const a=personSignals(persons[i]),b=personSignals(persons[j]);const reasons=[];if(a.emails.some(x=>b.emails.includes(x)))reasons.push('mismo correo');if(a.dnis.some(x=>b.dnis.includes(x)))reasons.push('mismo DNI/NIE');if(a.nameBirth.some(x=>b.nameBirth.includes(x)))reasons.push('mismo nombre y fecha de nacimiento');if(reasons.length)out.push({a:persons[i],b:persons[j],reasons})}return out}
function mergePersons(primaryId,secondaryId){if(primaryId===secondaryId)return;const A=persons.find(p=>p.id===primaryId),B=persons.find(p=>p.id===secondaryId);if(!A||!B)return;const aPlayers=players.filter(p=>p.personId===A.id),bPlayers=players.filter(p=>p.personId===B.id);let keepPlayer=aPlayers[0]||null;for(const bp of bPlayers){if(!keepPlayer){bp.personId=A.id;keepPlayer=bp;continue}const clash=inscriptions.some(i=>i.playerId===keepPlayer.id&&inscriptions.some(j=>j.playerId===bp.id&&j.seasonId===i.seasonId));if(clash){showAppMessage('No se pueden fusionar automáticamente estas personas porque tienen dos inscripciones en la misma temporada. Requiere revisión manual.');return}inscriptions.forEach(x=>{if(x.playerId===bp.id)x.playerId=keepPlayer.id});representations.forEach(x=>{if(x.playerId===bp.id)x.playerId=keepPlayer.id});playerTeams.forEach(x=>{if(x.playerId===bp.id)x.playerId=keepPlayer.id});medicals.forEach(x=>{if(x.playerId===bp.id)x.playerId=keepPlayer.id});statusHistory.forEach(x=>{if(x.playerId===bp.id)x.playerId=keepPlayer.id});users.forEach(u=>{if(u.playerId===bp.id)u.playerId=keepPlayer.id});if(!keepPlayer.dni&&bp.dni)keepPlayer.dni=bp.dni;if(!keepPlayer.birth&&bp.birth)keepPlayer.birth=bp.birth;players=players.filter(x=>x.id!==bp.id)}
  const aUsers=users.filter(u=>u.personId===A.id),bUsers=users.filter(u=>u.personId===B.id);let keepUser=aUsers[0]||null;for(const bu of bUsers){if(!keepUser){bu.personId=A.id;keepUser=bu;continue}keepUser.roles=[...new Set([...(keepUser.roles||[]),...(bu.roles||[])])];keepUser.emailAliases=[...new Set([...(keepUser.emailAliases||[]),bu.email,...(bu.emailAliases||[])].filter(x=>x&&x!==keepUser.email))];representations.forEach(r=>{if(r.userId===bu.id)r.userId=keepUser.id});const bc=coaches.find(c=>c.userId===bu.id),ac=coaches.find(c=>c.userId===keepUser.id);if(bc){if(ac){ac.assignments=[...(ac.assignments||[]),...(bc.assignments||[])];ac.hasLicense=ac.hasLicense||bc.hasLicense;ac.delegateCourse=ac.delegateCourse||bc.delegateCourse;coaches=coaches.filter(c=>c.id!==bc.id)}else bc.userId=keepUser.id}users=users.filter(x=>x.id!==bu.id)}
  users.forEach(u=>{if(u.personId===B.id)u.personId=A.id});players.forEach(p=>{if(p.personId===B.id)p.personId=A.id});A.name=A.name||B.name;A.email=A.email||B.email;A.dni=A.dni||B.dni;A.mergedFrom=[...(A.mergedFrom||[]),B.id,...(B.mergedFrom||[])];persons=persons.filter(p=>p.id!==B.id);saveAll();writeJSON(K.persons,persons);recordAudit('Fusión de personas','',`${B.name} → ${A.name}`);renderPersons();renderClubUsers();renderClub();}
function duplicatePlayerMatch(name,birth,dni,excludeId=''){const nd=normDni(dni),nn=normText(name);return players.find(p=>p.id!==excludeId&&((nd&&normDni(p.dni)===nd)||(birth&&p.birth===birth&&normText(p.name)===nn)))}
function personWithOwnDni(dni,excludePersonId=''){const nd=normDni(dni);return nd?persons.find(p=>p.id!==excludePersonId&&normDni(p.dni)===nd):null}
const hasRole=(u,r)=>!!u&&normalizeUser(u).roles.includes(r);
const internalRoles=u=>normalizeUser(u).roles.filter(r=>['admin','club','coach'].includes(r));
const roleAvailable=(u,r,when=isoToday())=>hasRole(u,r)&&!(r==='player'&&u.pendingActivationDate&&when<u.pendingActivationDate);
const availableRoles=u=>normalizeUser(u).roles.filter(r=>roleAvailable(u,r));
const workflowLabel=k=>WORKFLOW.find(x=>x.key===k)?.label||'Pendiente de revisión';
const coachRoleLabel=v=>v==='first'?'Entrenador principal':v==='second'?'Segundo entrenador':v==='goalkeeper'?'Entrenador de porteros':v==='fitness'?'Preparador físico':String(v||'—');
const uid=p=>`${p}-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;

// V96.6.24: Supabase is the exclusive runtime source of business data.
// No demo seeds, legacy migrations or localStorage-backed business database are allowed.
let users=[],players=[],persons=[],seasons=[],categories=[],teams=[],inscriptions=[],representations=[],playerTeams=[],medicals=[],coaches=[],statusHistory=[],audit=[],currentUser=null,currentRole=null,currentSeasonId='s-2026';
let dbCoachesLoaded=false;
let clubQuickFilter='all',medicalQuickFilter='all';
let dbSeasons=[],dbCategories=[],dbTeams=[],dbCategoryRules=[],dbEconomicConfigs=[],dbFederationIntegrations=[],dbPersons=[],dbPersonRoles=[],dbRoleCatalog=[],dbStructureLoaded=false;
let dbCoachFormations=[],dbCoachLicenses=[],dbCoachSeasonRows=[],dbCoachAvailability=[],dbCoachPrivacy=[],dbTeamSchedules=[];
let remoteClubPlayers=[],selectedRemotePlayerId=null;
// PERF-01A FICHAS-LISTA-01: isolated list snapshot and one ephemeral detail. Preview OFF by default.
let fichasListSnapshot=null,fichasListInFlight=null,fichasListSerial=0;
let fichasDetail=null,fichasDetailSerial=0,fichasDetailStale=false;
let identityContextGeneration=0;
let selectedEconomicTeamId=null,selectedEconomicPlayerId=null,economicReturnPlayerId=null;
let remoteFamilyPlayers=[];
let remoteFamilyLoadPromise=null;
let editingFromCorrection=false;
let remoteMedicalAppointments=[];
let remoteMedicalRows=[];
// PERF-01A: independent, context-scoped RRMM list. No persisted business cache.
let medicalListSnapshot=null,medicalListInFlight=null,medicalListSerial=0,medicalRenderSerial=0;
let medicalFastLegacyContextKey=null; // DEMO: session-scoped automatic fallback on failed fast reads.
// PERF-01A: selected RRMM detail is ephemeral and scoped to the current identity and view.
let medicalDetailSerial=0,independentMedicalDetailTarget=null;
const PENDING_SIGNUP_KEY='yebenes-pending-signup-v1';
const AUTH_REDIRECT_URL=YEBENES_CONFIG.authRedirectUrl;
let selectedPlayerId=null,editingPlayerId=null,selectedMedicalPlayerId=null,selectedMedicalPersonId=null,selectedMedicalCoachId=null,selectedMedicalContext='player',editingCoachId=null,selectedCoachPersonId=null,editingTeamId=null,selectedPersonAdminId=null,pendingCoachAssignments=[],pendingUserAssignments=[],pendingMinorConsentAction=null;

// Pure domain helpers. These do not load or persist business data; Supabase remains the runtime source of truth.
function categoryByName(name){return categories.find(c=>c.name===name)}
function categoryName(id){return categories.find(c=>c.id===id)?.name||'Sin categoría'}
function teamName(id){return teams.find(t=>t.id===id)?.name||'Sin equipo'}
function seasonName(id){return seasons.find(s=>s.id===id)?.name||'—'}
function currentSeason(){return seasons.find(s=>s.id===currentSeasonId)||seasons[0]}
function seasonStartYear(seasonId=currentSeasonId){const s=seasons.find(x=>x.id===seasonId);return s?.startDate?Number(s.startDate.slice(0,4)):Number(String(s?.name||'').slice(0,4))||new Date().getFullYear()}
function categoryForBirth(birth,seasonId=currentSeasonId){if(!birth)return null;const y=Number(String(birth).slice(0,4)),sy=seasonStartYear(seasonId);let name='';if(y===sy-4||y===sy-5)name='Chupetín';else if(y===sy-6||y===sy-7)name='Prebenjamín';else if(y===sy-8||y===sy-9)name='Benjamín';else if(y===sy-10||y===sy-11)name='Alevín';else if(y===sy-12||y===sy-13)name='Infantil';else if(y===sy-14||y===sy-15)name='Cadete';else if(y>=sy-18&&y<=sy-16)name='Juvenil';else if(y<=sy-19)name='Senior';return categoryByName(name)||null}
function syncInscriptionCategory(i){const p=players.find(x=>x.id===i.playerId),cat=categoryForBirth(p?.birth,i.seasonId);if(cat&&i.categoryId!==cat.id){i.categoryId=cat.id;return true}return false}
function recalculateSeasonCategories(seasonId=currentSeasonId){let changed=false;inscriptions.filter(i=>i.seasonId===seasonId).forEach(i=>{if(syncInscriptionCategory(i))changed=true});if(changed)saveInscriptions();return changed}
function isBetween(d,start,end){return (!start||d>=start)&&(!end||d<=end)}
function activeTeamAssignment(playerId,seasonId=currentSeasonId,when=isoToday()){return playerTeams.filter(a=>a.playerId===playerId&&a.seasonId===seasonId&&isBetween(when,a.startDate,a.endDate)).sort((a,b)=>(b.startDate||'').localeCompare(a.startDate||''))[0]||null}
function activeRepresentation(playerId,when=isoToday()){return representations.filter(r=>r.playerId===playerId&&isBetween(when,r.startDate,r.endDate)).sort((a,b)=>(b.startDate||'').localeCompare(a.startDate||''))[0]||null}
function inscriptionFor(playerId,seasonId=currentSeasonId){return inscriptions.find(i=>i.playerId===playerId&&i.seasonId===seasonId)||null}
function latestMedical(playerId){return medicals.filter(m=>m.playerId===playerId).sort((a,b)=>(b.expiry||b.date||'').localeCompare(a.expiry||a.date||''))[0]||null}
function ageOn(birth,date=isoToday()){const b=parseDate(birth),d=parseDate(date);if(!b||!d)return null;let a=d.getFullYear()-b.getFullYear();if(d.getMonth()<b.getMonth()||(d.getMonth()===b.getMonth()&&d.getDate()<b.getDate()))a--;return a}
// REG-PEOPLE: this is an early self-declaration guard, not documentary age verification.
// Real identity/role checks stay on the backend, even if a caller bypasses the form.
function regPeoplePublicSignupBirthError(value,today=isoToday()){
  const birth=String(value||'').trim();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(birth))return 'Indica tu fecha de nacimiento para continuar.';
  const [year,month,day]=birth.split('-').map(Number);
  const check=new Date(year,month-1,day);
  if(birth<'1900-01-01'||check.getFullYear()!==year||check.getMonth()+1!==month||check.getDate()!==day)
    return 'La fecha de nacimiento no es válida.';
  if(ageOn(birth,today)<18)return 'El alta pública solo está disponible para mayores de 18 años. Los menores deben solicitar el acceso al club mediante su tutor.';
  return '';
}
function eighteenthBirthday(p){return addYears(p.birth,18)}
function daysTo18(p){const d=eighteenthBirthday(p);return d?dayDiff(isoToday(),d):null}
function repUserName(r){return users.find(u=>u.id===r?.userId)?.name||'Sin representante'}
function currentPlayerUser(p){return users.find(u=>hasRole(u,'player')&&u.playerId===p.id)||null}
function currentSeasonTeams(){return teams.filter(t=>t.seasonId===currentSeasonId)}
function recordAudit(action,playerId='',detail='',actorId=currentUser?.id||'system'){audit.unshift({id:uid('a'),date:new Date().toISOString(),actorId,action,playerId,detail});saveAudit()}
function addStatusHistory(inscriptionId,playerId,from,to,note=''){statusHistory.unshift({id:uid('h'),date:new Date().toISOString(),actorId:currentUser?.id||'system',inscriptionId,playerId,from,to,note});saveStatusHistory()}
function actorName(id){return users.find(u=>u.id===id)?.name||(id==='system'?'Sistema':'Usuario')}

// Legacy local save helpers remain inert only for unreachable pre-Supabase branches.
// They must never persist business entities in browser storage.
function saveAll(){}
function saveUsers(){} function savePlayers(){} function saveSeasons(){}
function saveCategories(){} function saveTeams(){} function saveInscriptions(){}
function saveReps(){} function savePlayerTeams(){} function saveMedicals(){}
function saveCoaches(){} function saveStatusHistory(){} function saveAudit(){}
function reloadSessionContext(){
  const savedRole=localStorage.getItem(K.sessionRole),roles=currentUser?availableRoles(currentUser):[];
  currentRole=currentUser&&roles.includes(savedRole)?savedRole:(roles[0]||null);
}

function applyAgeTransitions(){
  const today=isoToday();let changed=false;
  players.forEach(p=>{
    const birthday=eighteenthBirthday(p);if(!birthday||today<birthday)return;
    const r=activeRepresentation(p.id,today);if(r?.type==='guardian'&&!r.legalException){r.endDate=birthday;changed=true;recordAudit('Representación de tutor finalizada automáticamente',p.id,`Mayoría de edad: ${fmt(birthday)}`,'system')}
    const pu=currentPlayerUser(p);if(pu&&pu.pendingActivationDate&&today>=pu.pendingActivationDate&&!pu.active){pu.active=true;pu.pendingActivationDate='';changed=true;representations.push({id:uid('r'),playerId:p.id,userId:pu.id,type:'self',startDate:birthday,endDate:'',reason:'Mayoría de edad',legalException:false});recordAudit('Autorrepresentación activada automáticamente',p.id,'Cuenta de jugador activada','system')}
  });if(changed){saveUsers();saveReps();saveAudit()}
}

function familyAccessPlayers(){
  if(currentRole==='player')return players.filter(p=>p.id===currentUser.playerId);
  if(currentRole!=='family')return [];
  const ids=representations.filter(r=>r.userId===currentUser.id&&r.type==='guardian'&&isBetween(isoToday(),r.startDate,r.endDate)).map(r=>r.playerId);
  return players.filter(p=>ids.includes(p.id));
}
function activeCoachAssignments(userId){const c=coaches.find(x=>x.userId===userId);return c&&c.active!==false?(c.assignments||[]).filter(a=>isBetween(isoToday(),a.startDate,a.endDate)):[]}
function activeProfileCoachAssignments(){return activeCoachAssignments(currentUser?.authUserId||currentUser?.id)}
function visiblePlayers(){
  if(currentRole!=='coach')return players.filter(p=>inscriptionFor(p.id));
  const teamIds=activeCoachAssignments(currentUser.id).map(a=>a.teamId);return players.filter(p=>p.active!==false).filter(p=>{const a=activeTeamAssignment(p.id);return a&&teamIds.includes(a.teamId)})
}
function playerVM(p){const i=inscriptionFor(p.id);const ta=activeTeamAssignment(p.id);const rep=activeRepresentation(p.id);return {p,i,ta,rep,category:categoryName(i?.categoryId),team:teamName(ta?.teamId)}}


async function loadSupabaseStructure(){
  if(!sb||!currentUser)return;
  const [seasonRes,catRes,teamRes,ruleRes,fedRes]=await Promise.all([
    sb.from('temporadas').select('id,nombre,anio_inicio,anio_fin,fecha_inicio,fecha_fin,estado').order('anio_inicio',{ascending:false}),
    sb.from('categorias').select('id,codigo,nombre,orden,activo').order('orden',{ascending:true}),
    sb.from('equipos').select('id,temporada_id,categoria_id,nombre,codigo,genero,modalidad,activo').order('nombre',{ascending:true}),
    sb.from('reglas_categoria_temporada').select('temporada_id,categoria_id,anio_nacimiento_desde,anio_nacimiento_hasta,activo'),
    sb.from('equipo_integraciones_federacion').select('id,equipo_id,proveedor,competition_id,group_id,game_type,external_team_id,config,activo,ultima_validacion_at,ultima_validacion_ok,ultima_validacion_mensaje').eq('proveedor','RFFM')
  ]);
  if(seasonRes.error)throw seasonRes.error;
  if(catRes.error)throw catRes.error;
  if(teamRes.error)throw teamRes.error;
  if(ruleRes.error)throw ruleRes.error;
  if(fedRes.error)throw fedRes.error;
  dbSeasons=(seasonRes.data||[]).map(x=>({id:x.id,name:x.nombre,startDate:x.fecha_inicio,endDate:x.fecha_fin,status:x.estado,active:x.estado!=='cerrada'}));
  dbCategories=(catRes.data||[]).map(x=>({id:x.id,code:x.codigo,name:x.nombre,order:x.orden,active:x.activo!==false}));
  dbTeams=(teamRes.data||[]).map(x=>({id:x.id,seasonId:x.temporada_id,categoryId:x.categoria_id,name:x.nombre,code:x.codigo,gender:x.genero,modality:x.modalidad,active:x.activo!==false}));
  dbCategoryRules=(ruleRes.data||[]).map(x=>({seasonId:x.temporada_id,categoryId:x.categoria_id,from:x.anio_nacimiento_desde,to:x.anio_nacimiento_hasta,active:x.activo!==false}));
  dbFederationIntegrations=fedRes.data||[];
  dbStructureLoaded=true;
  renderSeasonContextHeader();
  // V96.4.25: keep bootstrap lightweight. Rich coach/person domains are loaded
  // only by the views/operations that need them. Coach role needs assignments
  // immediately to scope the default player list to its own teams.
  if(currentRole==='coach') await loadSupabaseCoaches();
}
// Exact PostgREST paging: do not silently truncate the Person/role directory.
async function regPeopleReadAll(makeQuery,{pageSize=400,limit=40000}={}){
  const all=[];let total=null;
  for(let offset=0;offset<limit;offset+=pageSize){
    const {data,count,error}=await makeQuery().range(offset,offset+pageSize-1);
    if(error)throw error;
    if(total===null)total=count;
    all.push(...(data||[]));
    if(all.length>=total)break;
    if(!(data||[]).length)throw new Error('Paginación inconsistente en Personas.');
  }
  if(total===null||all.length!==total)throw new Error('Directorio incompleto: supera el límite controlado o se truncó una página.');
  return all;
}
async function loadSupabasePersons(){
  if(!sb||!currentUser||!can('people.manage'))return [];
  const [personRows,roles,personRoles]=await Promise.all([
    regPeopleReadAll(()=>sb.from('personas').select('id,auth_user_id,nombre,primer_apellido,segundo_apellido,email_contacto,telefono,fecha_nacimiento,activo',{count:'exact'}).order('id',{ascending:true})),
    regPeopleReadAll(()=>sb.from('roles').select('id,codigo,nombre',{count:'exact'}).order('id',{ascending:true})),
    regPeopleReadAll(()=>sb.from('persona_roles').select('persona_id,rol_id,fecha_desde,fecha_hasta,activo',{count:'exact'}).order('persona_id',{ascending:true}).order('rol_id',{ascending:true}))
  ]);
  dbPersons=personRows;dbRoleCatalog=roles;dbPersonRoles=personRoles;return dbPersons;
}
function remotePersonName(p){return [p?.nombre,p?.primer_apellido,p?.segundo_apellido].filter(Boolean).join(' ')||'Persona'}
function remotePersonRoleCodes(personId){const today=isoToday(),ids=dbPersonRoles.filter(x=>x.persona_id===personId&&x.activo!==false&&(!x.fecha_desde||x.fecha_desde<=today)&&(!x.fecha_hasta||x.fecha_hasta>=today)).map(x=>x.rol_id);return dbRoleCatalog.filter(r=>ids.includes(r.id)).map(r=>r.codigo)}
async function loadSupabaseCoaches(){
  dbCoachesLoaded=false;
  if(!sb||!currentUser)return [];
  const internal=canAny('coaches.manage','players.read_assigned','medical.read_assigned','rffm.results.read_assigned');
  if(!internal){coaches=[];return []}
  const seasonId=dbActiveSeason()?.id||null;
  const [coachRes,assignmentRes,formationRes,licenseRes,seasonRes,availabilityRes,privacyRes,scheduleRes]=await Promise.all([
    sb.from('entrenadores').select('id,persona_id,activo,licencia_tipo,licencia_numero,curso_delegado,observaciones'),
    sb.from('asignaciones_entrenador_equipo').select('id,entrenador_id,equipo_id,fecha_desde,fecha_hasta,funcion,cancelada_at,motivo_fin'),
    sb.from('entrenador_formaciones').select('id,entrenador_id,tipo,nombre_otro,estado,fecha_inicio,fecha_obtencion,entidad_emisora,numero_acreditacion,fecha_caducidad,verificacion_estado'),
    seasonId?sb.from('entrenador_licencias_rffm').select('id,entrenador_id,temporada_id,tipo,nombre_otro,numero,fecha_expedicion,fecha_caducidad,estado_excepcional,verificacion_estado').eq('temporada_id',seasonId):Promise.resolve({data:[],error:null}),
    seasonId?sb.from('entrenador_temporadas').select('entrenador_id,temporada_id,estado,disponibilidad_confirmada_at').eq('temporada_id',seasonId):Promise.resolve({data:[],error:null}),
    seasonId?sb.from('entrenador_disponibilidad').select('entrenador_id,temporada_id,dia_semana,tipo,hora_desde,hora_hasta').eq('temporada_id',seasonId):Promise.resolve({data:[],error:null}),
    sb.from('entrenador_privacidad').select('entrenador_id,compartir_email,compartir_telefono,compartir_foto'),
    seasonId?sb.from('horarios_equipo').select('id,equipo_id,dia_semana,hora_inicio,hora_fin,activo').eq('activo',true):Promise.resolve({data:[],error:null})
  ]);
  for(const r of [coachRes,assignmentRes,formationRes,licenseRes,seasonRes,availabilityRes,privacyRes,scheduleRes])if(r?.error)throw r.error;
  dbCoachFormations=formationRes.data||[];dbCoachLicenses=licenseRes.data||[];dbCoachSeasonRows=seasonRes.data||[];dbCoachAvailability=availabilityRes.data||[];dbCoachPrivacy=privacyRes.data||[];dbTeamSchedules=scheduleRes.data||[];
  const personIds=[...new Set((coachRes.data||[]).map(x=>x.persona_id).filter(Boolean))];
  let personRows=[],consentRows=[],medicalRows=[],playerRows=[],coachAppointmentRows=[],coachAppointmentNotifications=[];
  if(personIds.length){
    const [pr,mr,jr]=await Promise.all([
      sb.from('personas').select('id,auth_user_id,nombre,primer_apellido,segundo_apellido,email_contacto,telefono,fecha_nacimiento,activo').in('id',personIds),
      sb.from('reconocimientos_medicos').select(['admin','club'].includes(currentRole)?'id,persona_id,jugador_id,fecha_reconocimiento,fecha_valido_hasta,fecha_validacion_rffm,resultado':'id,persona_id,jugador_id,fecha_reconocimiento,fecha_valido_hasta,fecha_validacion_rffm').in('persona_id',personIds).order('fecha_reconocimiento',{ascending:false}),
      sb.from('jugadores').select('id,persona_id,activo').in('persona_id',personIds)
    ]);
    if(pr.error)throw pr.error;if(mr.error)throw mr.error;if(jr.error)throw jr.error;
    personRows=pr.data||[];medicalRows=mr.data||[];playerRows=jr.data||[];
    const ar=await sb.from('citas_reconocimiento_medico').select('id,persona_id,jugador_id,fecha_hora,lugar,direccion,indicaciones,estado,comunicada_at').in('persona_id',personIds).eq('estado','programada').order('fecha_hora',{ascending:true});
    if(ar.error)throw ar.error;coachAppointmentRows=ar.data||[];
    const citaIds=coachAppointmentRows.map(x=>x.id);
    if(citaIds.length){const nr=await sb.from('notificaciones_salida').select('id,cita_id,destinatario_tipo,destinatario_email,tipo,estado,enviado_at').in('cita_id',citaIds).order('created_at',{ascending:true});if(!nr.error)coachAppointmentNotifications=nr.data||[];}
  }
  if(personIds.length&&can('coaches.manage')){
    const {data,error}=await sb.from('autorizaciones_menor').select('persona_menor_id,estado,fecha_desde,fecha_hasta,version_texto').in('persona_menor_id',personIds).eq('tipo','entrenador_menor');
    if(error)console.warn('No se pudo cargar el estado de autorizaciones de entrenadores menores',error);else consentRows=data||[];
  }
  const pm=new Map(personRows.map(x=>[x.id,x]));
  const consentMap=new Map(),consentPriority={aceptada:4,pendiente:3,pendiente_email:2,revocada:1,rechazada:1,finalizada_mayoria_edad:1};
  for(const a of consentRows){const prev=consentMap.get(a.persona_menor_id);if(!prev||(consentPriority[a.estado]||0)>(consentPriority[prev.estado]||0))consentMap.set(a.persona_menor_id,a)}
  const today=isoToday();
  const validLicense=l=>l.verificacion_estado==='verificada'&&!l.estado_excepcional&&(!l.fecha_caducidad||l.fecha_caducidad>=today);
  coaches=(coachRes.data||[]).map(c=>{
    const person=pm.get(c.persona_id)||{};
    const assignments=(assignmentRes.data||[]).filter(a=>a.entrenador_id===c.id&&!a.cancelada_at).map(a=>({id:a.id,teamId:a.equipo_id,coachRole:a.funcion||'first',startDate:a.fecha_desde||'',endDate:a.fecha_hasta||'',cancelledAt:a.cancelada_at||null,endReason:a.motivo_fin||''}));
    const isMinor=!!person.fecha_nacimiento&&person.fecha_nacimiento>new Date(new Date().setFullYear(new Date().getFullYear()-18)).toISOString().slice(0,10);
    const consent=consentMap.get(c.persona_id)||null;
    const formations=dbCoachFormations.filter(x=>x.entrenador_id===c.id);
    const licenses=dbCoachLicenses.filter(x=>x.entrenador_id===c.id);
    const validLicenses=licenses.filter(validLicense);
    const delegate=formations.find(x=>x.tipo==='delegado'&&x.estado==='vigente'&&x.verificacion_estado==='verificada');
    const delegateInProgress=formations.some(x=>x.tipo==='delegado'&&x.estado==='en_curso');
    const technical=formations.filter(x=>['uefa_c','uefa_b','uefa_a','uefa_pro','tecnico_deportivo','tecnico_deportivo_superior'].includes(x.tipo)&&x.estado==='vigente');
    const inProgress=formations.filter(x=>x.estado==='en_curso');
    const latestMedical=medicalRows.find(x=>x.persona_id===c.persona_id)||null;
    const medState=medicalState(latestMedical?{date:latestMedical.fecha_reconocimiento,expiry:latestMedical.fecha_valido_hasta}:null);
    const playerRow=playerRows.find(x=>x.persona_id===c.persona_id&&x.activo!==false)||null;
    const appointment=coachAppointmentRows.find(x=>x.persona_id===c.persona_id)||null;
    const appointmentNotifications=appointment?coachAppointmentNotifications.filter(x=>x.cita_id===appointment.id):[];
    const seasonRow=dbCoachSeasonRows.find(x=>x.entrenador_id===c.id)||null;
    const hasCurrentAssignment=assignments.some(a=>assignmentState(a)==='active'&&(!seasonId||dbTeams.find(t=>t.id===a.teamId)?.seasonId===seasonId));
    const seasonState=!c.activo?'baja':hasCurrentAssignment?'activo':'sin_asignacion';
    const benchLicensed=validLicenses.length>0;
    const minorOk=!isMinor||consent?.estado==='aceptada';
    const benchState=benchLicensed&&minorOk?'acreditada':(validLicenses.length||delegate||delegateInProgress||technical.length||inProgress.length)?'pendiente':'sin_habilitacion';
    return {id:c.id,personId:c.persona_id,userId:person.auth_user_id||null,name:[person.nombre,person.primer_apellido,person.segundo_apellido].filter(Boolean).join(' ')||'Entrenador',firstName:person.nombre||'',lastName1:person.primer_apellido||'',lastName2:person.segundo_apellido||'',email:person.email_contacto||'',phone:person.telefono||'',birth:person.fecha_nacimiento||'',isMinor,minorConsentStatus:consent?.estado||null,minorConsentVersion:consent?.version_texto||null,assignments,hasLicense:validLicenses.length>0,licenseType:validLicenses.map(x=>x.tipo).join(', '),licenseNumber:validLicenses.map(x=>x.numero).filter(Boolean).join(', '),delegateCourse:!!delegate,delegateInProgress,formations,licenses,validLicenses,technicalFormations:technical,trainingInProgress:inProgress,medical:latestMedical,medicalState:medState,seasonState,availabilityConfirmed:!!seasonRow?.disponibilidad_confirmada_at,availabilityConfirmedAt:seasonRow?.disponibilidad_confirmada_at||null,availability:dbCoachAvailability.filter(x=>x.entrenador_id===c.id),benchState,isPlayer:!!playerRow,playerId:playerRow?.id||null,medicals:medicalRows.filter(x=>x.persona_id===c.persona_id),appointment,appointmentNotifications,legacyLicenseType:c.licencia_tipo||'',legacyLicenseNumber:c.licencia_numero||'',legacyDelegateCourse:c.curso_delegado===true,legacyNotes:c.observaciones||'',active:c.activo!==false};
  });
  dbCoachesLoaded=true;
  return coaches;
}
function coachFormationLabel(f){const labels={delegado:'Curso de Delegado',uefa_c:'UEFA C',uefa_b:'UEFA B',uefa_a:'UEFA A',uefa_pro:'UEFA PRO',tecnico_deportivo:'Técnico Deportivo',tecnico_deportivo_superior:'Técnico Deportivo Superior',otra:f?.nombre_otro||'Otra'};return labels[f?.tipo]||f?.tipo||'—'}
function coachBenchLabel(c){return c?.benchState==='acreditada'?'Habilitación acreditada':c?.benchState==='pendiente'?'Pendiente de acreditar licencia RFFM':'Sin habilitación registrada'}
function coachBenchReason(c){if(c?.benchState==='acreditada')return c.validLicenses?.length?`Licencia RFFM vigente: ${c.validLicenses.map(x=>x.tipo).join(', ')}`:'Vía habilitante vigente';if(c?.benchState==='pendiente'){if(c.delegateCourse)return 'Curso de Delegado verificado · Sin licencia federativa vigente en la temporada activa';if(c.delegateInProgress)return 'Curso de Delegado en curso · Sin licencia federativa vigente';if(c.technicalFormations?.length)return 'Titulación técnica registrada · Sin licencia federativa vigente en la temporada activa';return 'Existe información formativa pendiente de completar con una licencia RFFM vigente'}return 'No consta una vía habilitante federativa vigente'}
function coachBenchClass(c){return c?.benchState==='acreditada'?'complete':c?.benchState==='pendiente'?'pending':'returned'}
function coachMinorConsentBadge(c){
  if(!c?.isMinor)return '';
  if(c.minorConsentStatus==='aceptada')return '<div class="meta"><span class="status complete">Autorización tutor: vigente</span></div>';
  if(c.minorConsentStatus==='pendiente')return '<div class="meta"><span class="status pending">Autorización tutor: pendiente</span></div>';
  return '<div class="meta"><span class="status returned">Autorización tutor: no vigente</span></div>';
}
function renderCoachMinorConsentPanel(){
  const el=$('#coachMinorConsentPanel');if(!el)return;
  const c=coaches.find(x=>x.id===editingCoachId);
  if(!c?.isMinor){el.hidden=true;el.innerHTML='';return}
  const status=c.minorConsentStatus||'sin_solicitud';
  let badge='<span class="status returned">No vigente</span>',detail='El tutor debe autorizar expresamente la actividad como entrenador antes de poder añadir asignaciones.',action='';
  if(status==='aceptada'){badge='<span class="status complete">Vigente</span>';detail='La autorización del tutor está vigente. Se pueden gestionar asignaciones deportivas.'}
  else if(status==='pendiente'){badge='<span class="status pending">Pendiente</span>';detail='La solicitud ya ha sido enviada al tutor. Hasta que la autorice no se pueden añadir asignaciones.'}
  else if(status==='pendiente_email'){badge='<span class="status pending">Pendiente de correo</span>';detail='Antes de solicitar el consentimiento, el tutor debe informar un correo propio del menor desde Familia > Datos.'}
  else if(['club','admin'].includes(currentRole)){action='<button type="button" class="secondary small" id="requestMinorCoachConsent">Solicitar nueva autorización</button>'}
  const label={pendiente_email:'Pendiente de correo propio',revocada:'Revocada',rechazada:'Rechazada',finalizada_mayoria_edad:'Finalizada por mayoría de edad',sin_solicitud:'No solicitada'}[status]||status;
  el.hidden=false;
  el.className='workflow-box compact-consent';
  el.innerHTML=`<span class="eyebrow dark">Autorización de entrenador menor</span><div class="checklist"><div class="check"><span>Estado</span><strong>${badge}</strong></div>${status!=='aceptada'&&status!=='pendiente'?`<div class="check"><span>Último estado</span><strong>${esc(label)}</strong></div>`:''}</div><p class="meta">${esc(detail)}</p>${action}`;
  const b=$('#requestMinorCoachConsent');if(b)b.onclick=requestMinorCoachConsent;
}
async function requestMinorCoachConsent(){
  const c=coaches.find(x=>x.id===editingCoachId);if(!c?.personId||!sb)return;
  const b=$('#requestMinorCoachConsent');if(b){b.disabled=true;b.textContent='Solicitando…'}
  try{
    const {error}=await sb.rpc('solicitar_autorizacion_entrenador_menor',{p_persona_id:c.personId});
    if(error)throw error;
    await loadSupabaseCoaches();
    renderCoaches();
    renderCoachMinorConsentPanel();
    const fresh=coaches.find(x=>x.id===editingCoachId);
    setCoachAssignmentGuard(fresh?.minorConsentStatus==='pendiente_email'?'El tutor debe informar primero un correo propio del menor. La solicitud de autorización quedará disponible automáticamente después.':'Solicitud enviada al tutor. Hasta que la autorice no se podrán añadir asignaciones.','info');
  }catch(err){setCoachAssignmentGuard(`No se ha podido solicitar la autorización del tutor: ${err.message||err}`)}
  finally{const x=$('#requestMinorCoachConsent');if(x){x.disabled=false;x.textContent='Solicitar nueva autorización'}}
}
async function ensureMinorCoachAssignmentAllowed(personId){
  if(!personId||!sb)return true;
  let p=dbPersons.find(x=>x.id===personId);
  if(!p){const {data,error}=await sb.from('personas').select('id,fecha_nacimiento').eq('id',personId).maybeSingle();if(error)throw error;p=data}
  const birth=p?.fecha_nacimiento||p?.birth||'';
  if(!birth)return true;
  const d=new Date();d.setFullYear(d.getFullYear()-18);const cutoff=d.toISOString().slice(0,10);
  if(birth<=cutoff)return true;
  const {data,error}=await sb.from('autorizaciones_menor').select('id,estado,fecha_desde,fecha_hasta').eq('persona_menor_id',personId).eq('tipo','entrenador_menor').eq('estado','aceptada').maybeSingle();
  if(error)throw error;
  const today=isoToday();return !!data&&(!data.fecha_desde||data.fecha_desde<=today)&&(!data.fecha_hasta||data.fecha_hasta>=today);
}
function coachTeamName(id){return dbStructureLoaded?(dbTeams.find(t=>t.id===id)?.name||'—'):teamName(id)}
function coachTeamCategoryId(id){return dbStructureLoaded?dbTeams.find(t=>t.id===id)?.categoryId:teams.find(t=>t.id===id)?.categoryId}
function dbActiveSeason(){return dbSeasons.find(s=>s.status==='activa')||dbSeasons[0]||null}
function seasonStatusLabel(status){return status==='activa'?'Vigente':status==='en_cierre'?'En proceso de cierre':status==='cerrada'?'Cerrada':'Planificación'}
function dbContextSeason(){
  if(!dbSeasons.length)return null;
  let saved=null;try{saved=localStorage.getItem(K.contextSeason)}catch{}
  const stored=dbSeasons.find(s=>s.id===saved);
  if(stored)return stored;
  const fallback=dbActiveSeason()||dbSeasons.find(s=>s.status==='planificacion')||dbSeasons[0]||null;
  if(fallback)try{localStorage.setItem(K.contextSeason,fallback.id)}catch{}
  return fallback;
}
function setDbContextSeason(id){
  const season=dbSeasons.find(s=>s.id===id);if(!season)return null;
  try{localStorage.setItem(K.contextSeason,season.id)}catch{}
  renderSeasonContextHeader();return season;
}
function renderSeasonContextHeader(){
  const staticEl=$('#seasonContextStatic'),control=$('#seasonContextControl'),select=$('#seasonContextSelect'),badge=$('#seasonContextBadge');
  const privileged=can('structure.manage')&&dbStructureLoaded;
  const active=dbActiveSeason(),context=privileged?dbContextSeason():active;
  if($('#currentSeasonLabel'))$('#currentSeasonLabel').textContent=(context||active)?.name||currentSeason()?.name||'';
  if(!staticEl||!control||!select||!badge)return;
  staticEl.classList.toggle('hidden',privileged);control.classList.toggle('hidden',!privileged);
  if(!privileged)return;
  select.innerHTML=dbSeasons.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  select.value=context?.id||'';badge.textContent=seasonStatusLabel(context?.status);badge.dataset.state=context?.status||'planificacion';
}
// FCH-1: Fichas follows the explicit management season, not the current sports season.
// Assigned rosters and RRMM keep their own active-season contracts.
function fichasManagementSeason(){
  return ['admin','club'].includes(currentRole)&&can('structure.manage')?dbContextSeason():dbActiveSeason();
}
function fichasHistoricalSeason(season=fichasManagementSeason()){
  return !!season&&(season.status==='cerrada'||!!season.endDate&&season.endDate<isoToday());
}
const FICHAS_EFFECTIVE_STATES=new Set(['datos_validados','documentacion_validada','lista_para_federar','ficha_tramitada']);
function fichasWasValidatedBeforeCancellation(events){
  return (events||[]).some(e=>FICHAS_EFFECTIVE_STATES.has(e.estado_anterior)||FICHAS_EFFECTIVE_STATES.has(e.estado_nuevo));
}
function fichasSeasonIncludes(v,season=fichasManagementSeason()){
  if(!v?.inscription)return false;
  if(v.inscription.estado==='cancelada')return v.hadEffectiveInscription===true;
  // Player activity is a global present-day flag, not proof of historical enrollment.
  // The season inscription is authoritative, whether the player is still active today or not.
  return true;
}
// Madrid midnight as an instant, including the 23h/25h DST transition days.
function fichasMadridMidnight(day){
  const utc=Date.parse(day+'T00:00:00Z');
  if(!Number.isFinite(utc))throw new Error('Fecha de temporada inválida');
  const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  let instant=utc;
  for(let n=0;n<3;n++){
    const parts=Object.fromEntries(fmt.formatToParts(new Date(instant)).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
    const local=Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day),Number(parts.hour),Number(parts.minute));
    instant+=utc-local;
  }
  return instant;
}
function fichasAssignmentBounds(a){
  const start=String(a.fecha_desde||''),end=String(a.fecha_hasta||'');
  const instant=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)?fichasMadridMidnight(v):Date.parse(v);
  const begin=start?instant(start):-Infinity;
  const finish=end?(/^\d{4}-\d{2}-\d{2}$/.test(end)?fichasMadridMidnight(new Date(Date.parse(end+'T00:00:00Z')+86400000).toISOString().slice(0,10)):instant(end)):Infinity;
  if(Number.isNaN(begin)||Number.isNaN(finish))throw new Error('Intervalo de asignación no válido');
  return {begin,finish};
}
function fichasAssignmentForSeason(rows,season=fichasManagementSeason(),now=Date.now()){
  if(!season)return null;
  const historical=fichasHistoricalSeason(season);
  const begin=historical&&season.startDate?fichasMadridMidnight(season.startDate):now;
  const finish=historical&&season.endDate?fichasMadridMidnight(new Date(Date.parse(season.endDate+'T00:00:00Z')+86400000).toISOString().slice(0,10)):now;
  return (rows||[]).filter(a=>{
    const span=fichasAssignmentBounds(a);
    return historical?span.begin<finish&&span.finish>begin:span.begin<=now&&span.finish>now;
  }).sort((a,b)=>fichasAssignmentBounds(b).begin-fichasAssignmentBounds(a).begin)[0]||null;
}
function dbCategoryName(id){return dbCategories.find(c=>c.id===id)?.name||'—'}
function categoryAgeOrder(categoryId,remote=dbStructureLoaded){
  if(remote){
    const c=dbCategories.find(x=>x.id===categoryId);
    return Number.isFinite(Number(c?.order))?Number(c.order):9999;
  }
  const ix=categories.findIndex(x=>x.id===categoryId);
  return ix>=0?ix:9999;
}
function sortTeamsByCategoryAge(list,remote=dbStructureLoaded){
  return [...list].sort((a,b)=>{
    const catDiff=categoryAgeOrder(a.categoryId,remote)-categoryAgeOrder(b.categoryId,remote);
    if(catDiff!==0)return catDiff;
    return String(a.name||'').localeCompare(String(b.name||''),'es',{numeric:true,sensitivity:'base'});
  });
}
function dbSeasonTeams(){const s=dbContextSeason();return s?dbTeams.filter(t=>t.seasonId===s.id):[]}
function dbCategoryForBirth(birth){
  if(!birth)return null;
  const season=dbActiveSeason(),year=Number(String(birth).slice(0,4));
  if(!season||!year)return null;
  const rule=dbCategoryRules.find(r=>r.seasonId===season.id&&r.active&&(r.from==null||year>=r.from)&&(r.to==null||year<=r.to));
  return rule?dbCategories.find(c=>c.id===rule.categoryId)||null:null;
}

async function loadSupabaseIdentity(authUser){
  if(!sb||!authUser)return null;
  const {data:verified,error:verifyError}=await sb.auth.getUser();
  if(verifyError||verified?.user?.id!==authUser.id)throw verifyError||new Error('No se pudo verificar tu sesión.');
  if(!verified.user.email_confirmed_at)throw new Error('REG_PEOPLE_EMAIL_NOT_VERIFIED');
  // Loading an existing profile must be read-only. This RPC is VOLATILE and
  // can update personas/auditoria: only call it for a confirmed email change,
  // never during every login, session restore or read-only coach visit.
  const {data:person,error:personError}=await sb
    .from('personas')
    .select('id,nombre,primer_apellido,segundo_apellido,fecha_nacimiento,email_contacto,telefono,activo')
    .eq('auth_user_id',authUser.id)
    .maybeSingle();
  if(personError)throw personError;
  if(!person)return normalizeUser({id:authUser.id,authUserId:authUser.id,personId:null,identityPending:true,name:authUser.email||'Usuario',email:authUser.email||'',signupBirth:String(verified.user.user_metadata?.club_signup_birth_date||''),roles:[],profiles:[],capabilitiesByRole:{},source:'supabase',active:true});
  if(person.activo===false)throw new Error('La persona asociada a esta cuenta está inactiva.');
  // Compare the authenticated, confirmed address with the linked Person's
  // contact address before invoking the deliberately write-capable RPC.
  const verifiedEmail=String(verified.user.email||'').trim().toLowerCase();
  const linkedEmail=String(person.email_contacto||'').trim().toLowerCase();
  if(!verifiedEmail)throw new Error('REG_PEOPLE_EMAIL_NOT_VERIFIED');
  let emailSyncReviewPending=false;
  if(verifiedEmail!==linkedEmail){
    const {error:syncError}=await sb.rpc('reg_people_sincronizar_email_verificado_v1');
    // Never auto-link another Person with the same address; keep the linked
    // account usable but flag the conflict for authorized manual review.
    emailSyncReviewPending=Boolean(syncError&&String(syncError.message||'').includes('REG_PEOPLE_IDENTITY_REVIEW_REQUIRED'));
    if(syncError&&!emailSyncReviewPending)throw syncError;
  }

  const {data:assignments,error:assignError}=await sb
    .from('persona_roles')
    .select('id,rol_id,activo,fecha_desde,fecha_hasta')
    .eq('persona_id',person.id);
  if(assignError)throw assignError;

  const roleIds=[...new Set((assignments||[]).map(x=>x.rol_id).filter(Boolean))];
  let roleRows=[];
  if(roleIds.length){
    const {data,error}=await sb.from('roles').select('id,codigo,nombre').in('id',roleIds);
    if(error)throw error;
    roleRows=data||[];
  }
  const byId=new Map(roleRows.map(r=>[r.id,r]));
  const today=isoToday();
  const profiles=(assignments||[])
    .filter(a=>a.activo!==false && (!a.fecha_desde||a.fecha_desde<=today) && (!a.fecha_hasta||a.fecha_hasta>=today))
    .map(a=>{
      const role=byId.get(a.rol_id),roleCode=String(role?.codigo||'').trim();
      if(!roleCode)return null;
      return {grantId:a.id,roleCode,roleName:role?.nombre||roleCode,legacyRole:DB_ROLE_TO_APP[roleCode]||null};
    })
    .filter(profile=>profile?.legacyRole);
  const roles=profiles.map(profile=>profile.legacyRole);

  const {data:identityDoc,error:docError}=await sb
    .from('documentos_identidad')
    .select('tipo,numero,es_principal,activo')
    .eq('persona_id',person.id)
    .eq('activo',true)
    .order('es_principal',{ascending:false})
    .limit(1)
    .maybeSingle();
  if(docError)throw docError;
  const {data:capabilityRows,error:capabilityError}=await sb.rpc('mis_capacidades');
  if(capabilityError)throw capabilityError;
  const capabilitiesByRole={};
  for(const row of capabilityRows||[]){
    const roleCode=String(row?.rol_codigo||'').trim(),capability=String(row?.capacidad_codigo||'').trim();
    if(!roleCode||!capability)continue;
    (capabilitiesByRole[roleCode]??=[]).push(capability);
  }
  Object.keys(capabilitiesByRole).forEach(k=>capabilitiesByRole[k]=[...new Set(capabilitiesByRole[k])]);
  const fullName=[person.nombre,person.primer_apellido,person.segundo_apellido].filter(Boolean).join(' ');
  return normalizeUser({
    id:authUser.id,
    authUserId:authUser.id,
    personId:person.id,
    name:fullName||authUser.email||'Usuario',
    email:authUser.email||person.email_contacto||'',
    phone:person.telefono||'',
    birth:person.fecha_nacimiento||'',
    documentType:identityDoc?.tipo||'',
    documentNumber:identityDoc?.numero||'',
    emailSyncReviewPending,
    roles:[...new Set(roles)],
    profiles,
    capabilitiesByRole,
    active:true,
    source:'supabase'
  });
}

// REG-PEOPLE: no personal data, documents or chosen roles in localStorage.
try{localStorage.removeItem(PENDING_SIGNUP_KEY)}catch{}
async function loadIdentityWithPending(authUser){return loadSupabaseIdentity(authUser)}
// PERF-01A: read *all* federation requirements; Supabase may cap a single response at 1000 rows.
// Batching by inscription keeps requests bounded; exact counts detect truncation before snapshot publication.
const REMOTE_FEDERATION_REQUIREMENT_FIELDS='id,inscripcion_id,codigo,nombre,obligatorio,requiere_archivo,estado,current_documento_id,motivo_rechazo,revisado_at,nueva_version_solicitada_at,motivo_nueva_version,declarado_realizado_at,declarado_realizado_por,created_at';
function remoteFederationRequirementQuery(ids,exactCount=false){
  return sb.from('requisitos_federativos_inscripcion')
    .select(REMOTE_FEDERATION_REQUIREMENT_FIELDS,exactCount?{count:'exact'}:{})
    .in('inscripcion_id',ids)
    .order('created_at',{ascending:true}).order('id',{ascending:true});
}
async function loadRemoteFederationRequirementGroup(inscriptionIds){
  const pageSize=500;
  const first=await remoteFederationRequirementQuery(inscriptionIds,true).range(0,pageSize-1);
  if(first.error)throw first.error;
  const total=first.count,rows=first.data||[];
  if(!Number.isSafeInteger(total)||total<0)throw new Error('No se pudo verificar el total de requisitos federativos.');
  if(rows.length!==Math.min(total,pageSize))throw new Error('Respuesta parcial de requisitos federativos (primera página).');
  const remaining=[];
  for(let offset=pageSize;offset<total;offset+=pageSize){
    remaining.push(remoteFederationRequirementQuery(inscriptionIds).range(offset,offset+pageSize-1));
  }
  const pages=await Promise.all(remaining);
  for(let i=0;i<pages.length;i++){
    const page=pages[i];if(page.error)throw page.error;
    if((page.data||[]).length!==Math.min(pageSize,total-(i+1)*pageSize))throw new Error('Respuesta parcial de requisitos federativos (paginación).');
    rows.push(...page.data);
  }
  return rows;
}
async function loadCompleteRemoteFederationRequirements(inscriptionIds){
  const ids=[...new Set((inscriptionIds||[]).filter(Boolean))];
  if(!ids.length)return [];
  const groups=[];
  for(let i=0;i<ids.length;i+=100)groups.push(ids.slice(i,i+100));
  const pages=await Promise.all(groups.map(loadRemoteFederationRequirementGroup));
  const rows=pages.flat();
  if(new Set(rows.map(row=>row.id)).size!==rows.length)throw new Error('Requisitos federativos duplicados entre páginas.');
  rows.sort((a,b)=>String(a.created_at||'').localeCompare(String(b.created_at||''))||String(a.id).localeCompare(String(b.id)));
  return rows.map(row=>{const clean={...row};delete clean.created_at;return clean;});
}

// FCH-3E/I1: database DATE fields use the club local calendar; team assignments
// use absolute TIMESTAMPTZ instants and exclusive [start, end) boundaries.
function madridToday(at=new Date()){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(at);
  const values=Object.fromEntries(parts.map(part=>[part.type,part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
function remoteEffectiveAssignment(rows,inscriptionId,atMs=Date.now()){
  return (rows||[]).filter(row=>{
    if(row.inscripcion_id!==inscriptionId||!row.fecha_desde)return false;
    const from=Date.parse(row.fecha_desde),until=row.fecha_hasta?Date.parse(row.fecha_hasta):Infinity;
    return Number.isFinite(from)&&(until===Infinity||Number.isFinite(until))&&from<=atMs&&atMs<until;
  }).sort((a,b)=>Date.parse(b.fecha_desde)-Date.parse(a.fecha_desde))[0]||null;
}
async function loadRemoteFamilyData(){
  remoteFamilyPlayers=[];
  if(!sb||!currentUser||!['family','player'].includes(currentRole))return remoteFamilyPlayers;
  let playerIds=[];
  if(currentRole==='family'){
    const {data,error}=await sb.from('representaciones_jugador').select('id,jugador_id,fecha_desde,fecha_hasta').eq('representante_persona_id',currentUser.personId);
    if(error)throw error;
    const today=madridToday();
    playerIds=(data||[]).filter(r=>(!r.fecha_desde||r.fecha_desde<=today)&&(!r.fecha_hasta||r.fecha_hasta>=today)).map(r=>r.jugador_id);
  }else{
    const {data,error}=await sb.from('jugadores').select('id').eq('persona_id',currentUser.personId);
    if(error)throw error;
    playerIds=(data||[]).map(x=>x.id);
  }
  playerIds=[...new Set(playerIds)];
  if(!playerIds.length)return remoteFamilyPlayers;
  const {data:playerRows,error:pErr}=await sb.from('jugadores').select('id,persona_id,activo,fecha_alta,fecha_baja').in('id',playerIds);
  if(pErr)throw pErr;
  const personIds=[...new Set((playerRows||[]).map(x=>x.persona_id))];
  const {data:personRows,error:personErr}=personIds.length?await sb.from('personas').select('id,nombre,primer_apellido,segundo_apellido,fecha_nacimiento,email_contacto,telefono').in('id',personIds):{data:[],error:null};
  if(personErr)throw personErr;
  let childIdentityRows=[];if(personIds.length){const dr=await sb.from('documentos_identidad').select('id,persona_id,tipo,numero,es_principal,activo,created_at').in('persona_id',personIds).eq('activo',true).order('created_at',{ascending:false});if(dr.error)throw dr.error;childIdentityRows=dr.data||[];}
  const season=dbActiveSeason();
  let insRows=[];
  if(season){const res=await sb.from('inscripciones').select('id,jugador_id,temporada_id,categoria_id,fecha_solicitud,estado,observaciones').in('jugador_id',playerIds).eq('temporada_id',season.id);if(res.error)throw res.error;insRows=res.data||[];}
  const insIds=insRows.map(x=>x.id);
  let assignRows=[];
  if(insIds.length){const res=await sb.from('asignaciones_jugador_equipo').select('inscripcion_id,equipo_id,fecha_desde,fecha_hasta').in('inscripcion_id',insIds);if(res.error)throw res.error;assignRows=res.data||[];}
  let reqRows=[],fedDocRows=[];
  if(insIds.length){
    reqRows=await loadCompleteRemoteFederationRequirements(insIds);
    const dr=await sb.from('documentos_federativos').select('id,requisito_id,inscripcion_id,storage_path,nombre_original,mime_type,subtipo,estado,motivo_rechazo,aportado_at,revisado_at').in('inscripcion_id',insIds).order('aportado_at',{ascending:false});if(dr.error)throw dr.error;fedDocRows=dr.data||[];
  }
  let medicalRows=[];{const res=await sb.from('reconocimientos_medicos').select('id,jugador_id,fecha_reconocimiento,fecha_valido_hasta,fecha_validacion_rffm,resultado,created_at').in('jugador_id',playerIds).order('fecha_reconocimiento',{ascending:false});if(res.error)throw res.error;medicalRows=res.data||[];}
  let appointmentRows=[];{const res=await sb.from('citas_reconocimiento_medico').select('id,jugador_id,fecha_hora,lugar,direccion,indicaciones,estado,comunicada_at').in('jugador_id',playerIds).eq('estado','programada').order('fecha_hora',{ascending:true});if(res.error)throw res.error;appointmentRows=res.data||[];}
  let economicRows=[],familyEconomicConfigs=[];if(insIds.length){const er=await sb.from('situacion_economica_inscripcion').select('inscripcion_id,configuracion_id,equipo_id,importe_total,importe_pagado,estado_economico,fraccionamiento_clubber_validado,fecha_validacion_fraccionamiento,apto_para_ficha').in('inscripcion_id',insIds);if(er.error)throw er.error;economicRows=er.data||[];const cfgIds=[...new Set((economicRows||[]).map(x=>x.configuracion_id).filter(Boolean))];if(cfgIds.length){const cr=await sb.from('configuracion_economica_equipo').select('id,importe_inscripcion,admite_fraccionamiento,requiere_pago_ficha').in('id',cfgIds);if(cr.error)throw cr.error;familyEconomicConfigs=cr.data||[];}}
  const personsById=new Map((personRows||[]).map(x=>[x.id,x]));
  const identityByPerson=new Map();for(const d of childIdentityRows){if(!identityByPerson.has(d.persona_id)||d.es_principal)identityByPerson.set(d.persona_id,d)}
  const insByPlayer=new Map(insRows.map(x=>[x.jugador_id,x]));
  const medicalByPlayer=new Map();
  for(const record of medicalRows){if(!medicalByPlayer.has(record.jugador_id))medicalByPlayer.set(record.jugador_id,[]);medicalByPlayer.get(record.jugador_id).push(record)}
  const assignmentAtMs=Date.now();
  remoteFamilyPlayers=(playerRows||[]).map(p=>{
    const person=personsById.get(p.persona_id)||{};const ins=insByPlayer.get(p.id)||null;
    const assignment=ins?remoteEffectiveAssignment(assignRows,ins.id,assignmentAtMs):null;
    const team=assignment?dbTeams.find(t=>t.id===assignment.equipo_id):null;
    const isAdult=!!person.fecha_nacimiento&&ageOn(person.fecha_nacimiento)>=18;const requirements=ins?reqRows.filter(r=>r.inscripcion_id===ins.id&&!(isAdult&&r.codigo==='autorizacion_tutor')):[];
    const fedDocs=ins?fedDocRows.filter(d=>d.inscripcion_id===ins.id):[];
    const docsComplete=requirements.length>0&&requirements.filter(r=>r.obligatorio).every(r=>r.estado==='validado');
    const appointment=appointmentRows.find(a=>a.jugador_id===p.id&&new Date(a.fecha_hora)>=new Date())||null;const medicals=medicalByPlayer.get(p.id)||[];const medical=medicals[0]||null;const economic=ins?economicRows.find(e=>e.inscripcion_id===ins.id)||null:null;const economicConfig=economic?(familyEconomicConfigs.find(c=>c.id===economic.configuracion_id)||{importe_inscripcion:economic.importe_total,requiere_pago_ficha:true,admite_fraccionamiento:true}):null;const identity=identityByPerson.get(p.persona_id)||null;return {id:p.id,personId:p.persona_id,name:[person.nombre,person.primer_apellido,person.segundo_apellido].filter(Boolean).join(' '),firstName:person.nombre||'',surname1:person.primer_apellido||'',surname2:person.segundo_apellido||'',birth:person.fecha_nacimiento||'',playerEmail:person.email_contacto||'',playerPhone:person.telefono||'',childDocumentType:identity?.tipo||'',childDocumentNumber:identity?.numero||'',active:p.activo!==false,inscription:ins,categoryName:ins?dbCategoryName(ins.categoria_id):'—',teamName:team?.name||'Sin equipo',assignment,appointment,medical,medicals,requirements,fedDocs,economic,economicConfig,docsLabel:docsComplete?'Completa':requirements.some(r=>r.estado==='rechazado'||r.estado==='nueva_version_solicitada')?'Revisar':requirements.some(r=>['aportado','declarado_realizado'].includes(r.estado))?'En revisión':'Pendiente'};
  });
  return remoteFamilyPlayers;
}
function remoteStateMeta(state){
  const m={
    pendiente_revision_inicial:['pending','⚠ Pendiente','Pendiente de revisión'],
    devuelta_familia:['returned','↩ Revisar','Devuelto a familia'],
    datos_validados:['pending','En revisión','Datos validados'],
    documentacion_validada:['pending','En revisión','Documentación validada'],
    lista_para_federar:['complete','✓ Completa','Listo para federar'],
    ficha_tramitada:['complete','✓ Completa','Ficha tramitada'],
    cancelada:['returned','Cancelada','Cancelada']
  };
  return m[state]||['pending','⚠ Pendiente',state||'Pendiente'];
}
function remoteStateLabel(state){return remoteStateMeta(state)[2]}
function remotePlayerIsAdult(v){return !!v?.birth&&ageOn(v.birth)>=18}
function remotePlayerStateLabel(v,state=v?.inscription?.estado){if(state==='devuelta_familia'&&remotePlayerIsAdult(v)&&!v?.representation)return 'Correcciones solicitadas';return remoteStateLabel(state)}
function workflowPrimaryMeta(v){
  const state=v?.inscription?.estado||'pendiente_revision_inicial';
  if(state==='pendiente_revision_inicial'||state==='devuelta_familia')return {label:'✓ Validar datos personales',text:'Revisa los datos personales. Si son correctos, valídalos para continuar con la preparación de la ficha.'};
  if(state==='datos_validados')return {label:'✓ Confirmar documentación',text:'Los datos personales ya están validados. Confirma la documentación cuando todos los requisitos aplicables estén revisados.'};
  if(state==='documentacion_validada')return {label:'✓ Marcar listo para federar',text:'Comprueba equipo, reconocimiento médico y situación económica antes de marcar la ficha como lista para federar.'};
  if(state==='lista_para_federar')return {label:'✓ Marcar ficha tramitada',text:'La ficha cumple los requisitos implantados. Confirma cuando la tramitación federativa haya finalizado.'};
  return {label:'Ficha tramitada',text:'La ficha ya está marcada como tramitada.'};
}
function remoteStateIsComplete(state){return ['lista_para_federar','ficha_tramitada'].includes(state)}
function remoteStateProgress(state){return ({pendiente_revision_inicial:25,devuelta_familia:25,datos_validados:50,documentacion_validada:70,lista_para_federar:90,ficha_tramitada:100,cancelada:0})[state]??0}
let familyMinorCoachConsents=[];
function familyCoachConsentsFor(personId){return familyMinorCoachConsents.filter(x=>x.persona_menor_id===personId)}
function familyCoachConsentHtml(p){
  const rows=familyCoachConsentsFor(p.personId);
  if(!rows.length)return '';
  const waitingEmail=rows.find(x=>x.estado==='pendiente_email');
  const pending=rows.find(x=>x.estado==='pendiente');
  const active=rows.find(x=>x.estado==='aceptada');
  const history=rows.filter(x=>!['pendiente_email','pendiente','aceptada'].includes(x.estado));
  const historyLabel={rechazada:'Rechazada',revocada:'Revocada',finalizada_mayoria_edad:'Finalizada por mayoría de edad'};
  if(waitingEmail)return `<section class="workflow-box compact-consent"><span class="eyebrow dark">Actividad como entrenador</span><div class="family-alert"><strong>Falta correo propio del jugador</strong><p>Para continuar con la autorización de ${esc(p.name)} como entrenador menor, informa primero un correo propio en esta ficha.</p><button type="button" class="primary small edit-remote-family" data-id="${esc(p.id)}">Informar correo</button></div>${history.length?`<details class="workflow-history"><summary>Histórico (${history.length})</summary>${history.map(a=>`<div class="check"><span>${fmt(a.respondida_at||a.fecha_hasta||a.solicitada_at)}</span><strong>${esc(historyLabel[a.estado]||a.estado)}</strong></div>`).join('')}</details>`:''}</section>`;
  if(pending)return `<section class="workflow-box compact-consent"><span class="eyebrow dark">Actividad como entrenador</span><div class="family-alert"><strong>Autorización pendiente</strong><p>El club solicita tu autorización para que ${esc(p.name)} pueda desempeñar funciones de entrenador mientras sea menor de edad.</p><div class="workflow-actions"><button type="button" class="primary small minor-coach-consent" data-id="${esc(pending.id)}" data-name="${esc(p.name)}" data-action="accept">Autorizar</button><button type="button" class="secondary small minor-coach-consent" data-id="${esc(pending.id)}" data-name="${esc(p.name)}" data-action="reject">Rechazar</button></div></div>${history.length?`<details class="workflow-history"><summary>Histórico (${history.length})</summary>${history.map(a=>`<div class="check"><span>${fmt(a.respondida_at||a.fecha_hasta||a.solicitada_at)}</span><strong>${esc(historyLabel[a.estado]||a.estado)}</strong></div>`).join('')}</details>`:''}</section>`;
  if(active)return `<section class="workflow-box compact-consent"><span class="eyebrow dark">Actividad como entrenador</span><div class="checklist"><div class="check"><span>Autorización del tutor</span><strong class="status complete">Vigente</strong></div><div class="check"><span>Desde</span><strong>${fmt(active.fecha_desde||active.respondida_at||'')}</strong></div></div><button type="button" class="secondary small minor-coach-consent" data-id="${esc(active.id)}" data-name="${esc(p.name)}" data-action="revoke">Revocar autorización</button>${history.length?`<details class="workflow-history"><summary>Histórico (${history.length})</summary>${history.map(a=>`<div class="check"><span>${fmt(a.respondida_at||a.fecha_hasta||a.solicitada_at)}</span><strong>${esc(historyLabel[a.estado]||a.estado)}</strong></div>`).join('')}</details>`:''}</section>`;
  return history.length?`<section class="workflow-box compact-consent"><span class="eyebrow dark">Actividad como entrenador</span><div class="meta">No hay una autorización vigente.</div><details class="workflow-history" open><summary>Histórico (${history.length})</summary>${history.map(a=>`<div class="check"><span>${fmt(a.respondida_at||a.fecha_hasta||a.solicitada_at)}</span><strong>${esc(historyLabel[a.estado]||a.estado)}</strong></div>`).join('')}</details></section>`:'';
}
async function loadFamilyMinorCoachConsents(){
  familyMinorCoachConsents=[];
  if(currentRole!=='family'||!currentUser?.personId)return;
  const {data,error}=await sb.from('autorizaciones_menor').select('id,persona_menor_id,tutor_persona_id,tipo,estado,solicitada_at,respondida_at,fecha_desde,fecha_hasta,version_texto,motivo').eq('tutor_persona_id',currentUser.personId).eq('tipo','entrenador_menor').order('solicitada_at',{ascending:false});
  if(error){console.warn('No se pudieron cargar autorizaciones de entrenador menor',error);return}
  familyMinorCoachConsents=data||[];
}
function bindMinorCoachConsentButtons(root=document){root.querySelectorAll('.minor-coach-consent').forEach(b=>b.onclick=()=>openMinorCoachConsentDialog(b.dataset.id,b.dataset.name,b.dataset.action))}
function setFamilyProgress(value){const ring=document.querySelector('.progress-ring');const pct=Math.max(0,Math.min(100,Math.round(Number(value)||0)));if(ring){ring.style.setProperty('--p',pct);const span=ring.querySelector('span');if(span)span.textContent=`${pct}%`}}
// FCH-3E/I7: a single, role-scoped queue for every actionable family/player
// correction. These are projections of the already-authorized family snapshot,
// never additional unscoped queries or new administrative permissions.
function familyAttentionFor(p){
  const rows=familyCoachConsentsFor(p.personId),age=ageOn(p.birth),d18=p.birth?dayDiff(isoToday(),addYears(p.birth,18)):null;
  const items=[];
  if(p.inscription?.estado==='devuelta_familia')items.push({kind:'club_correction',tab:'summary',text:'El club ha solicitado revisar o corregir los datos del jugador.',detail:p.inscription.observaciones||'Revisa la indicación del club.'});
  if(!p.inscription&&canRenewRemoteInscription(p))items.push({kind:'renewal',tab:'summary',text:'Solicitar la renovación de inscripción de la temporada vigente.'});
  if(rows.some(x=>x.estado==='pendiente_email'))items.push({kind:'email',tab:'data',text:'Falta correo propio para continuar con su autorización como entrenador.'});
  if(rows.some(x=>x.estado==='pendiente'))items.push({kind:'consent',tab:'data',text:'Autorización de entrenador pendiente de revisar.'});
  if(rows.some(x=>x.estado==='aceptada')&&!p.playerEmail)items.push({kind:'email',tab:'data',text:'Este entrenador menor necesita un correo propio del jugador.'});
  if(age!==null&&age>=16&&age<18&&!p.playerEmail)items.push({kind:'email',tab:'data',text:'A partir de los 16 años es obligatorio informar un correo propio del jugador.'});
  if(age!==null&&age>=14&&age<18&&!p.childDocumentNumber)items.push({kind:'document',tab:'data',text:'A partir de los 14 años es obligatorio informar el DNI/NIE propio del jugador.'});
  if(d18!==null&&d18>=0&&d18<=90)items.push({kind:'adult',tab:'data',text:d18===0?'Cumple 18 años hoy. Revisa el correo propio y la transición a gestión autónoma.':`Cumple 18 años en ${d18} días. Revisa que el correo propio sea correcto.`});
  if(p.inscription&&p.inscription.estado!=='cancelada'){
    (p.requirements||[]).forEach(req=>{
      if(!['rechazado','nueva_version_solicitada'].includes(req.estado))return;
      const newer=req.estado==='nueva_version_solicitada';
      items.push({kind:'fed_requirement',tab:'docs',requirementId:req.id,
        text:`${req.nombre||'Requisito federativo'}: ${newer?'nueva versión solicitada':'rechazado por el club'}.`,
        detail:newer?req.motivo_nueva_version||'Aporta una nueva versión.':req.motivo_rechazo||'Revisa y vuelve a aportar o comunicar el requisito.'});
    });
  }
  return items;
}
function renderFamilyActionBanner(){
  const box=$('#familyActionBanner');if(!box)return;
  if(!['family','player'].includes(currentRole)){box.classList.add('hidden');box.innerHTML='';return}
  const entries=remoteFamilyPlayers.flatMap(p=>{
    const seen=new Set();
    return familyAttentionFor(p).filter(x=>{
      // Coalesce duplicate prompts for the same basic field, but never merge
      // separate returned federation requirements or a club correction.
      const k=x.kind==='fed_requirement'?`${x.kind}:${x.requirementId}`:x.kind;
      if(seen.has(k))return false;seen.add(k);return true;
    }).map(x=>({...x,player:p}));
  });
  if(!entries.length){box.classList.add('hidden');box.innerHTML='';return}
  box.classList.remove('hidden');
  box.innerHTML=`<div class="family-action-head"><div><strong>⚠ ${entries.length} ${entries.length===1?'acción pendiente':'acciones pendientes'}</strong><span>Revisa las solicitudes del club y los datos que necesitan tu intervención.</span></div></div><div class="family-action-list">${entries.map(e=>`<button type="button" class="family-action-item" data-player="${esc(e.player.id)}" data-tab="${esc(e.tab||'data')}" data-requirement="${esc(e.requirementId||'')}"><span><strong>${esc(e.player.name)}</strong><small>${esc(e.text)}</small>${e.detail?`<small class="family-action-reason">${esc(e.detail)}</small>`:''}</span><b>Revisar →</b></button>`).join('')}</div>`;
  box.querySelectorAll('.family-action-item').forEach(b=>b.onclick=()=>focusFamilyPlayerData(b.dataset.player,b.dataset.tab,b.dataset.requirement));
}
async function focusFamilyPlayerData(playerId,tabKey='data',requirementId=''){
  const contextKey=ensureFamilySelectedPlayerContext();
  if(playerId&&playerId!==familySelectedPlayerId){familySelectedPlayerId=playerId;sessionStorage.setItem(contextKey,playerId);paintRemoteFamily()}
  const card=document.querySelector(`.player-card[data-family-player="${CSS.escape(playerId)}"]`);if(!card)return;
  const tab=card.querySelector(`[data-family-card-tab="${CSS.escape(tabKey)}"]`);
  if(tab)tab.click();
  card.scrollIntoView({behavior:'smooth',block:'center'});
  if(tabKey==='docs'&&requirementId){
    // Open the existing private document manager at the exact rejected item.
    // The click does not upload, declare or alter any requirement.
    await openDocumentManager(playerId);
    const target=$('#documentModal')?.querySelector(`[data-document-requirement="${CSS.escape(requirementId)}"]`);
    if(target){target.classList.add('family-requirement-target');target.focus({preventScroll:true});target.scrollIntoView({block:'center'});}
  }else if(!tab){
    // An unregistered-season card has no tabs; point to the existing CTA,
    // without initiating renewal or any write from a navigation click.
    card.querySelector('.renew-remote-inscription')?.focus({preventScroll:true});
  }
}
// FCH-3E/I4: an existing identity can request a NEW seasonal inscription.
// This CTA never creates a new persona, jugador or representation.
function canRenewRemoteInscription(p){
  const season=dbActiveSeason(),age=ageOn(p?.birth,madridToday());
  return !!sb&&currentUser?.source==='supabase'&&['family','player'].includes(currentRole)
    &&season?.status==='activa'&&!!p?.id&&p.active!==false&&!p.inscription&&age!==null
    &&(currentRole==='family'?age<18:age>=18);
}
function remoteFamilyRenewalCard(p){
  const season=dbActiveSeason(),enabled=canRenewRemoteInscription(p);
  const explanation=enabled
    ?'Este jugador ya existe en el club, pero todavía no tiene inscripción en la temporada vigente. La renovación conserva su identidad e historial y crea una nueva inscripción pendiente de revisión.'
    :!season||season.status!=='activa'
      ?'No hay una temporada activa disponible para renovar.'
      :p.active===false?'El jugador está inactivo. Contacta con el club para revisar su situación.'
      :currentRole==='family'&&ageOn(p.birth,madridToday())>=18
        ?'Al cumplir 18 años, el jugador debe gestionar su inscripción desde su propia cuenta de Jugador.'
        :'No está disponible la renovación desde este perfil. Contacta con el club para revisar la inscripción.';
  return `<article class="player-card" data-family-player="${esc(p.id)}"><div class="row"><div><h3>${esc(p.name)}</h3><div class="meta">${esc(season?.name||'Temporada')} · Sin inscripción</div></div><span class="status pending">Sin inscripción</span></div><div class="family-alert"><strong>Renovación de temporada</strong><p>${esc(explanation)}</p>${enabled?`<button type="button" class="primary small renew-remote-inscription" data-id="${esc(p.id)}">Solicitar renovación de inscripción</button>`:''}</div></article>`;
}
const remoteRenewalsInFlight=new Set();
function remoteRenewalErrorMessage(error){
  const message=String(error?.message||error||'');
  const messages={
    FCH3E_RENEWAL_SEASON_NOT_ACTIVE:'La temporada ya no está activa. Actualiza la página o consulta al club.',
    FCH3E_RENEWAL_PLAYER_UNAVAILABLE:'El jugador no está activo o no está disponible. Contacta con el club.',
    FCH3E_RENEWAL_ADULT_SELF_REQUIRED:'Un jugador adulto debe renovar desde su propia cuenta de Jugador.',
    FCH3E_RENEWAL_TUTOR_UNAUTHORIZED:'No consta una representación legal vigente para este menor. Contacta con el club.',
    FCH3E_RENEWAL_CANCELLED_CONTACT_CLUB:'Esta temporada tiene una inscripción cancelada. El club debe revisar su situación.',
    FCH3E_RENEWAL_CATEGORY_NOT_CONFIGURED:'No existe una categoría única configurada para su edad en la temporada. Contacta con el club.',
    FCH3E_RENEWAL_MINOR_DOCUMENT_REQUIRED:'Para renovar, informa primero el DNI/NIE del jugador que ya tiene 14 años.',
    FCH3E_RENEWAL_MINOR_EMAIL_REQUIRED:'Para renovar, informa primero el correo propio del jugador que ya tiene 16 años.',
    FCH3E_RENEWAL_TUTOR_DOCUMENT_REQUIRED:'El tutor debe tener un documento principal registrado para renovar.',
    FCH3E_RENEWAL_BIRTH_REQUIRED:'Falta la fecha de nacimiento. Completa los datos del jugador antes de renovar.'
  };
  return Object.entries(messages).find(([key])=>message.includes(key))?.[1]||message;
}
async function renewRemoteInscription(playerId){
  if(remoteRenewalsInFlight.has(playerId))return;
  const p=remoteFamilyPlayers.find(x=>x.id===playerId),season=dbActiveSeason();
  if(!canRenewRemoteInscription(p)||!season)return;
  remoteRenewalsInFlight.add(playerId);
  const button=[...document.querySelectorAll('.renew-remote-inscription')].find(x=>x.dataset.id===playerId);
  if(button){button.disabled=true;button.textContent='Preparando renovación…'}
  try{
    const confirmed=await showAppConfirm({eyebrow:'INSCRIPCIONES',title:'Renovar inscripción',
      message:`¿Solicitar la inscripción de ${p.name} en ${season.name}? Se conservarán su identidad y temporadas anteriores; los requisitos federativos y económicos de la nueva temporada se gestionan por separado.`,
      confirmLabel:'Solicitar renovación',cancelLabel:'Cancelar'});
    if(!confirmed)return;
    if(button)button.textContent='Solicitando…';
    const {data,error}=await sb.rpc('renovar_inscripcion_jugador_v1',{p_jugador_id:p.id,p_temporada_id:season.id});
    if(error)throw error;
    const created=Array.isArray(data)?data[0]?.creada:data?.creada;
    await renderRemoteFamily({refresh:true});
    await showAppMessage(created===false?'La inscripción ya existía. Hemos actualizado la información disponible.':'Inscripción solicitada. Queda pendiente de revisión por el club.',{title:'Renovación de temporada',tone:'success'});
  }catch(err){
    console.error('Renovación de inscripción',err);
    await showAppMessage(`No se ha podido renovar la inscripción: ${remoteRenewalErrorMessage(err)}`,{title:'Renovación no completada',tone:'warning'});
  }finally{
    remoteRenewalsInFlight.delete(playerId);
    if(button?.isConnected){button.disabled=false;button.textContent='Solicitar renovación de inscripción'}
  }
}
function familyPlayerTabbedCard(p){
  const i=p.inscription;if(!i)return remoteFamilyRenewalCard(p);
  const [cls,badge]=remoteStateMeta(i.estado),fed=remotePlayerStateLabel(p,i.estado),returned=i.estado==='devuelta_familia';
  const docs=federationDocsProgress(p),m=remoteMedicalEvaluation(p),econ=economicState(p),attention=familyAttentionFor(p);
  const dataAlert=returned||attention.some(a=>a.tab==='data');
  const docsAlert=(p.requirements||[]).some(r=>['pendiente','aportado','declarado_realizado','rechazado','nueva_version_solicitada'].includes(r.estado)),medicalBlock=!m.apto,medicalWarn=m.key==='soon',insBlock=returned||!econ.ok,insWarn=!returned&&econ.ok&&!!econ.warning;
  return `<article class="player-card ${returned?'needs-action':''}" data-family-player="${esc(p.id)}"><div class="row"><div><h3>${esc(p.name)}</h3><div class="meta">${esc(p.categoryName)} · ${esc(dbActiveSeason()?.name||'')}</div></div><span class="status ${cls}">${esc(badge)}</span></div><div class="meta representation-line">${currentRole==='player'?'Autorrepresentación':'Tutor activo: '+esc(currentUser.name)}</div>
  <nav class="family-card-tabs" aria-label="Secciones de ${esc(p.name)}"><button class="family-card-tab active" type="button" data-family-card-tab="summary">Resumen</button><button class="family-card-tab" type="button" data-family-card-tab="data">Datos${dataAlert?' <span class="family-tab-alert">!</span>':''}</button><button class="family-card-tab" type="button" data-family-card-tab="docs">Documentos${docsAlert?' <span class="family-tab-alert">!</span>':''}</button><button class="family-card-tab" type="button" data-family-card-tab="medical">RRMM${medicalBlock?' <span class="family-tab-alert">!</span>':medicalWarn?' <span class="family-tab-alert amber">!</span>':''}</button><button class="family-card-tab" type="button" data-family-card-tab="inscription">Inscripción${insBlock?' <span class="family-tab-alert">!</span>':insWarn?' <span class="family-tab-alert amber">!</span>':''}</button></nav>
  <div class="family-card-panel active" data-family-card-panel="summary">${returned?`<div class="family-alert"><strong>El club solicita cambios</strong><p>${esc(i.observaciones||'Revisa la información de la ficha.')}</p><button class="primary small ${currentRole==='player'?'edit-self-player':'edit-remote-family'}" data-id="${esc(p.id)}">Revisar y modificar</button></div>`:''}${attention.length?`<div class="family-attention-note"><strong>⚠ Requiere atención</strong><span>${esc(attention[0].text)}</span></div>`:''}<div class="checklist"><div class="check"><span>Datos personales</span><strong>${esc(remotePersonalDataStatus(p).label)}</strong></div><div class="check"><span>Documentación</span><strong>${docs.pct}% · ${docs.valid}/${docs.total}</strong></div><div class="check"><span>RRMM</span><strong>${esc(m.apto?(m.key==='soon'?'⚠ '+m.label:'✓ Vigente'):'✕ '+m.label)}</strong></div><div class="check"><span>Equipo</span><strong>${esc(p.teamName)}</strong></div><div class="check"><span>Pago inscripción</span><strong>${econ.ok?'✓ '+esc(econ.label):'✕ '+esc(econ.label)}</strong></div><div class="check"><span>Federación</span><strong>${esc(fed)}</strong></div></div></div>
  <div class="family-card-panel" data-family-card-panel="data"><div class="checklist"><div class="check"><span>Jugador</span><strong>${esc(p.name)}</strong></div><div class="check"><span>Fecha de nacimiento</span><strong>${fmt(p.birth)}</strong></div><div class="check"><span>Correo propio</span><strong>${p.playerEmail?esc(p.playerEmail):'<span class="status pending">No informado</span>'}</strong></div><div class="check"><span>Teléfono</span><strong>${p.playerPhone?esc(p.playerPhone):'—'}</strong></div><div class="check"><span>DNI/NIE</span><strong>${p.childDocumentNumber?esc(String(p.childDocumentType||'').toUpperCase()+' · '+p.childDocumentNumber):'—'}</strong></div><div class="check"><span>Categoría</span><strong>${esc(p.categoryName)}</strong></div><div class="check"><span>Representación</span><strong>${currentRole==='player'?'Autorrepresentación':esc(currentUser.name)}</strong></div></div>${familyCoachConsentHtml(p)}${currentRole==='player'?`<button class="secondary small edit-self-player" data-id="${esc(p.id)}">Modificar mis datos</button>`:''}${currentRole==='family'?`<button class="${dataAlert?'primary':'secondary'} small edit-remote-family" data-id="${esc(p.id)}">${p.playerEmail?'Modificar datos / correo':'Informar correo y revisar datos'}</button>`:''}</div>
  <div class="family-card-panel" data-family-card-panel="docs">${federationProgressHtml(p,true)}<div class="card-actions"><button type="button" class="secondary small manage-docs" data-id="${esc(p.id)}" aria-disabled="false" onclick="openDocumentManager(this.dataset.id)">Gestionar documentación</button></div></div>
  <div class="family-card-panel" data-family-card-panel="medical"><div class="checklist"><div class="check"><span>Estado RRMM</span><strong>${esc(m.label)}</strong></div>${m.apto&&m.effectiveExpiry?`<div class="check"><span>Válido hasta</span><strong>${fmt(m.effectiveExpiry)}</strong></div>`:''}</div>${p.appointment?`<div class="appointment-family"><strong>📅 Próximo reconocimiento médico</strong><div>${esc(formatDateTime(p.appointment.fecha_hora))}</div><div>${esc(p.appointment.lugar||'')}</div>${p.appointment.direccion?`<div>${esc(p.appointment.direccion)}</div>`:''}${p.appointment.indicaciones?`<div class="meta">${esc(p.appointment.indicaciones)}</div>`:''}</div>`:'<div class="meta">Sin cita programada.</div>'}</div>
  <div class="family-card-panel" data-family-card-panel="inscription"><div class="checklist"><div class="check"><span>Estado</span><strong>${esc(fed)}</strong></div><div class="check"><span>Equipo</span><strong>${esc(p.teamName)}</strong></div><div class="check"><span>Situación económica</span><strong>${esc(econ.label)}</strong></div><div class="check"><span>Detalle económico</span><strong>${esc(econ.detail||'')}</strong></div></div></div></article>`;
}
function familyCardTabSnapshot(){
  const state={};
  $$('.player-card[data-family-player]').forEach(card=>{const active=card.querySelector('[data-family-card-tab].active');if(active)state[card.dataset.familyPlayer]=active.dataset.familyCardTab||'summary'});
  return state;
}
function restoreFamilyCardTabs(state={}){
  $$('.player-card[data-family-player]').forEach(card=>{const key=state[card.dataset.familyPlayer];if(!key)return;const tab=card.querySelector(`[data-family-card-tab="${CSS.escape(key)}"]`);if(tab)tab.click()});
}
function syncFamilyContextNav(tabKey='summary'){
  $$('[data-family-context-tab]').forEach(b=>b.classList.toggle('active',b.dataset.familyContextTab===tabKey));
}
function activateFamilySection(tabKey='summary'){
  const selected=getFamilySelectedPlayer();if(!selected)return;
  const card=document.querySelector(`.player-card[data-family-player="${CSS.escape(selected.id)}"]`);if(!card)return;
  const tab=card.querySelector(`[data-family-card-tab="${CSS.escape(tabKey)}"]`);if(tab)tab.click();
}
function bindFamilyContextNav(){
  $$('[data-family-context-tab]').forEach(b=>b.onclick=()=>activateFamilySection(b.dataset.familyContextTab));
  const profile=$('[data-family-profile-action]');if(profile)profile.onclick=openAccountProfile;
  const selected=getFamilySelectedPlayer();
  const card=selected?document.querySelector(`.player-card[data-family-player="${CSS.escape(selected.id)}"]`):null;
  const active=card?.querySelector('[data-family-card-tab].active')?.dataset.familyCardTab||'summary';syncFamilyContextNav(active);
}
function bindFamilyCardTabs(){
  $$('.player-card[data-family-player]').forEach(card=>{const tabs=[...card.querySelectorAll('[data-family-card-tab]')],panels=[...card.querySelectorAll('[data-family-card-panel]')];tabs.forEach(tab=>tab.onclick=()=>{tabs.forEach(x=>x.classList.toggle('active',x===tab));panels.forEach(p=>p.classList.toggle('active',p.dataset.familyCardPanel===tab.dataset.familyCardTab));if(card.dataset.familyPlayer===familySelectedPlayerId)syncFamilyContextNav(tab.dataset.familyCardTab)})});
}
async function renderMinorCoachConsents(){
  const box=$('#minorCoachConsentSection');
  if(box){box.classList.add('hidden');box.innerHTML=''}
  await loadFamilyMinorCoachConsents();
}
function openMinorCoachConsentDialog(id,name,action){
  pendingMinorConsentAction={id,name,action};
  const accept=action==='accept', reject=action==='reject', revoke=action==='revoke';
  $('#minorCoachConsentTitle').textContent=accept?'Autorizar funciones de entrenador':reject?'Rechazar autorización':'Revocar autorización de entrenador';
  $('#minorCoachConsentName').textContent=name;
  $('#minorCoachConsentText').textContent=accept?`Autorizo a ${name} a desempeñar funciones de entrenador en el C.D. Los Yébenes San Bruno mientras sea menor de edad. Esta autorización es independiente de mi representación del menor como jugador y podrá revocarse posteriormente.`:reject?`Vas a rechazar la solicitud para que ${name} desempeñe funciones de entrenador mientras sea menor de edad.`:`Vas a revocar la autorización para que ${name} desempeñe funciones de entrenador mientras sea menor de edad. Las asignaciones activas finalizarán inmediatamente y las futuras se cancelarán, conservándose la trazabilidad.`;
  $('#minorCoachConsentConfirm').textContent=accept?'Autorizar':reject?'Rechazar':'Revocar autorización';
  $('#minorCoachConsentFeedback').hidden=true;$('#minorCoachConsentModal').showModal();
}
async function submitMinorCoachConsent(){
  const a=pendingMinorConsentAction;if(!a)return;const b=$('#minorCoachConsentConfirm');
  const accept=a.action==='accept', reject=a.action==='reject', revoke=a.action==='revoke';
  b.disabled=true;b.textContent=accept?'Autorizando…':reject?'Rechazando…':'Revocando…';
  try{
    const call=revoke?await sb.rpc('revocar_autorizacion_entrenador_menor',{p_autorizacion_id:a.id}):await sb.rpc('responder_autorizacion_entrenador_menor',{p_autorizacion_id:a.id,p_aceptar:accept});
    if(call.error)throw call.error;
    $('#minorCoachConsentModal').close();pendingMinorConsentAction=null;await renderRemoteFamily();
  }
  catch(err){const f=$('#minorCoachConsentFeedback');f.textContent=`No se ha podido registrar la acción: ${err.message||err}`;f.hidden=false;f.className='warning-box'}
  finally{b.disabled=false;b.textContent=accept?'Autorizar':reject?'Rechazar':'Revocar autorización'}
}

// Las transiciones de mayoria de edad son mantenimiento interno (Edge Function).
// No se ejecutan desde sesiones de navegador: EXECUTE fue revocado por seguridad.

async function refreshRemoteFamilyData(){
  if(remoteFamilyLoadPromise)return remoteFamilyLoadPromise;
  remoteFamilyLoadPromise=(async()=>{
    await loadRemoteFamilyData();
    await renderMinorCoachConsents();
    return remoteFamilyPlayers;
  })();
  try{return await remoteFamilyLoadPromise}finally{remoteFamilyLoadPromise=null}
}
let familySelectedPlayerId='',familySelectedPlayerContextKey='';
function familyContextStorageKey(){return `yebenes-family-player:${currentUser?.id||currentUser?.personId||'anonymous'}`}
function ensureFamilySelectedPlayerContext(){
  const contextKey=familyContextStorageKey();
  if(familySelectedPlayerContextKey!==contextKey){
    familySelectedPlayerContextKey=contextKey;
    familySelectedPlayerId='';
  }
  return contextKey;
}
function getFamilySelectedPlayer(){
  if(!remoteFamilyPlayers.length)return null;
  const contextKey=ensureFamilySelectedPlayerContext();
  const stored=sessionStorage.getItem(contextKey)||'';
  const wanted=familySelectedPlayerId||stored;
  const player=remoteFamilyPlayers.find(p=>p.id===wanted)||remoteFamilyPlayers[0];
  familySelectedPlayerId=player.id;sessionStorage.setItem(contextKey,player.id);return player;
}
function familyPlayerSelectorItem(p,selected){
  const [cls,badge]=p.inscription?remoteStateMeta(p.inscription.estado):['pending','Sin inscripción'];
  return `<button type="button" class="family-player-choice ${selected?'active':''}" data-family-select-player="${esc(p.id)}" aria-pressed="${selected?'true':'false'}"><span class="family-player-avatar" aria-hidden="true">${esc((p.name||'?').trim().charAt(0).toUpperCase())}</span><span class="family-player-choice-copy"><strong>${esc(p.name)}</strong><small>${esc(p.categoryName||'Sin categoría')} · ${esc(dbActiveSeason()?.name||'')}</small></span><span class="status ${cls}">${esc(badge)}</span></button>`;
}
function bindFamilyPlayerSelector(){
  $$('[data-family-select-player]').forEach(b=>b.onclick=()=>{
    const tabs=familyCardTabSnapshot();
    const contextKey=ensureFamilySelectedPlayerContext();
    familySelectedPlayerId=b.dataset.familySelectPlayer;sessionStorage.setItem(contextKey,familySelectedPlayerId);
    paintRemoteFamily();restoreFamilyCardTabs(tabs);
  });
}
function paintRemoteFamily(){
  syncFamilyPlayerSidebarTitle();
  const selected=getFamilySelectedPlayer();
  const selector=$('#familyPlayerSelector');
  if(selector)selector.innerHTML=remoteFamilyPlayers.length?remoteFamilyPlayers.map(p=>familyPlayerSelectorItem(p,selected?.id===p.id)).join(''):'<div class="meta">Sin jugadores asociados.</div>';
  const mobile=$('#familySelectedPlayerMobile');
  if(mobile)mobile.innerHTML=selected?`<span>Jugador seleccionado</span><strong>${esc(selected.name)}</strong><small>${esc(selected.categoryName||'')} · ${esc(dbActiveSeason()?.name||'')}</small>`:'';
  $('#playersList').innerHTML=selected?familyPlayerTabbedCard(selected):'<div class="empty-card">No hay jugadores asociados a tu cuenta.</div>';
  $$('.edit-remote-family').forEach(b=>b.onclick=()=>openRemoteFamilyEdit(b.dataset.id));$$('.edit-self-player').forEach(b=>b.onclick=()=>openSelfPlayerEdit(b.dataset.id));$$('.renew-remote-inscription').forEach(b=>b.onclick=()=>renewRemoteInscription(b.dataset.id));
  bindFamilyCardTabs();bindFamilyPlayerSelector();bindFamilyContextNav();
  bindMinorCoachConsentButtons($('#playersList'));
  renderFamilyActionBanner();renderFamilyDocumentsSummary();
  $('#familyPlayerCount').textContent=currentRole==='player'?(remoteFamilyPlayers.length?'1 jugador · autorrepresentación':'Sin inscripción activa'):`${remoteFamilyPlayers.length} ${remoteFamilyPlayers.length===1?'jugador representado':'jugadores representados'}`;
  const progress=remoteFamilyPlayers.length?remoteFamilyPlayers.reduce((a,p)=>a+remoteStateProgress(p.inscription?.estado),0)/remoteFamilyPlayers.length:0;
  setFamilyProgress(progress);
}
async function renderRemoteFamily(options={}){
  const refresh=options.refresh!==false;
  const silent=options.silent===true||remoteFamilyPlayers.length>0;
  const familyTabs=familyCardTabSnapshot();
  if(refresh&&!silent)$('#playersList').innerHTML='<div class="empty-card">Cargando jugadores…</div>';
  try{if(refresh)await refreshRemoteFamilyData();paintRemoteFamily();restoreFamilyCardTabs(familyTabs)}
  catch(err){
    console.error('Carga familia Supabase',err);
    // A failed private query must never be rendered as an empty medical/payment history.
    // Avoid also reusing a partially loaded/stale snapshot after a failed refresh.
    remoteFamilyPlayers=[];
    const msg='<div class="app-status-panel app-status-panel--danger" role="alert"><span class="app-status-panel__icon" aria-hidden="true">!</span><div><strong>No se ha podido cargar toda la información de la familia.</strong><p>Los estados de inscripción, reconocimiento y pagos no están disponibles. No se mostrarán como pendientes por falta de datos.</p><button type="button" class="secondary small retry-remote-family">Reintentar</button></div></div>';
    $('#playersList').innerHTML=msg;
    if($('#familyDocumentsList'))$('#familyDocumentsList').innerHTML=msg;
    if($('#familyPlayerSelector'))$('#familyPlayerSelector').innerHTML='<div class="meta">Información no disponible.</div>';
    if($('#familySelectedPlayerMobile'))$('#familySelectedPlayerMobile').innerHTML='';
    if($('#familyActionBanner')){$('#familyActionBanner').classList.add('hidden');$('#familyActionBanner').innerHTML=''}
    if($('#familyPlayerCount'))$('#familyPlayerCount').textContent='Datos no disponibles';
    $$('.retry-remote-family').forEach(button=>button.onclick=()=>renderRemoteFamily({refresh:true}));
    setFamilyProgress(0);
  }
}


function federationReqState(req){
  const m={pendiente:['pending','Pendiente'],aportado:['pending','Aportado · pendiente de revisión'],declarado_realizado:['pending','Comunicado · pendiente de verificación'],validado:['complete','✓ Validado'],rechazado:['returned','⚠ Rechazado'],nueva_version_solicitada:['pending','↻ Nueva versión solicitada']};return m[req?.estado]||m.pendiente;
}
function currentFedDoc(player,req){
  const docs=(player?.fedDocs||[]).filter(d=>d.requisito_id===req?.id&&d.estado!=='sustituido');
  return docs.find(d=>d.id===req?.current_documento_id)||docs[0]||null;
}
function identitySubtypeLabel(v){return ({dni:'DNI',nie:'NIE',pasaporte:'Pasaporte',partida_nacimiento:'Partida de nacimiento',libro_familia:'Libro de Familia'})[v]||v||''}
function federationDocsProgress(player){const required=(player?.requirements||[]).filter(r=>r.obligatorio);const valid=required.filter(r=>r.estado==='validado').length;const total=required.length;const pct=total?Math.round(valid*100/total):0;return {valid,total,pct}}
function federationDocsComplete(player){const p=federationDocsProgress(player);return p.total>0&&p.valid===p.total}
function remoteDataValidated(player){return ['datos_validados','documentacion_validada','lista_para_federar','ficha_tramitada'].includes(player?.inscription?.estado)}
function remotePersonalDataStatus(player){
  const state=player?.inscription?.estado;
  if(state==='cancelada')return {key:'cancelled',label:'Cancelada'};
  if(state==='devuelta_familia')return {key:'returned',label:'↩ Correcciones solicitadas'};
  return remoteDataValidated(player)?{key:'validated',label:'✓ Validados por el club'}:{key:'pending',label:'⚠ Pendientes de validar'};
}
function moneyEUR(value){if(value===null||value===undefined||value==='')return '—';const n=Number(value);return Number.isFinite(n)?new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(n):'—'}
function economicState(player){
  if(currentRole==='coach')return {key:'hidden',label:'—',detail:'Información económica restringida al club y a la familia.',ok:true};
  const e=player?.economic||null,cfg=player?.economicConfig||null;
  if(!player?.assignment)return {key:'no_team',label:'Sin equipo',detail:'Asigna un equipo antes de configurar el pago.',ok:false};
  if(!cfg||cfg.importe_inscripcion===null||cfg.importe_inscripcion===undefined)return {key:'unconfigured',label:'Importe no configurado',detail:'El club debe configurar el importe de inscripción de este equipo.',ok:false};
  if(cfg.requiere_pago_ficha===false)return {key:'not_required',label:'No requerido',detail:'Este equipo no exige pago para tramitar la ficha.',ok:true};
  if(e?.apto_para_ficha){
    if(e.estado_economico==='pagado')return {key:'paid',label:'Pagado',detail:`${moneyEUR(e.importe_pagado)} de ${moneyEUR(e.importe_total)}`,ok:true};
    if(e.fraccionamiento_clubber_validado)return {key:'installments',label:'Fraccionamiento Cluber validado',detail:`Cobrado ${moneyEUR(e.importe_pagado)} de ${moneyEUR(e.importe_total)} · domiciliación validada`,ok:true,warning:false};
  }
  if(e?.estado_economico==='parcial')return {key:'partial',label:'Pago parcial',detail:`${moneyEUR(e.importe_pagado)} de ${moneyEUR(e.importe_total)} · pendiente de completar o validar Cluber`,ok:false};
  return {key:'pending',label:'Sin pagos',detail:`${moneyEUR(e?.importe_total??cfg.importe_inscripcion)} por abonar`,ok:false};
}
function economicSummaryHtml(player){const st=economicState(player),e=player?.economic,cfg=player?.economicConfig,total=Number(e?.importe_total??cfg?.importe_inscripcion??0),paid=Number(e?.importe_pagado||0),pending=Math.max(0,total-paid);return `<div class="economic-summary ${st.ok?'is-ready':'is-pending'}"><div class="row"><div><strong>${esc(st.label)}</strong><div class="meta">${esc(st.detail)}</div></div><span class="status ${st.ok?'complete':'pending'}">${st.ok?'✓ Habilitado':'Pendiente'}</span></div>${cfg?`<div class="economic-grid"><span>Importe <strong>${moneyEUR(total)}</strong></span><span>Pagado <strong>${moneyEUR(paid)}</strong></span><span>Pendiente <strong>${moneyEUR(pending)}</strong></span><span>Fraccionamiento <strong>${cfg.admite_fraccionamiento?'Permitido':'No'}</strong></span></div>`:''}</div>`}
// 113 RRMM: the most recent confirmed result governs medical aptitude. An
// unconfirmed record, a newer negative, or conflicting same-day records fails
// closed. This derives from already-fetched batched data; zero per-row RPCs.
function remoteMedicalEvaluation(v){
  const today=madridToday();
  const records=(v?.medicals?.length?v.medicals:v?.medical?[v.medical]:[])
    .filter(x=>x?.fecha_reconocimiento&&x.fecha_reconocimiento<=today);
  // Match private.perf01a_rrmm_estado_v1 (migration 113): pending rows are
  // ignored when choosing the most recent *confirmed* medical outcome.
  const confirmed=records.filter(x=>['superado','no_superado'].includes(x.resultado));
  if(!confirmed.length){
    if(records.length||(v?.appointment?.estado==='programada'&&appointmentIsPast(v.appointment)))
      return {key:'awaiting_result',label:'Pendiente de resultados',apto:false};
    return {key:'missing',label:'Sin reconocimiento confirmado',apto:false};
  }
  const lastDate=confirmed.reduce((latest,r)=>r.fecha_reconocimiento>latest?r.fecha_reconocimiento:latest,'');
  const latest=confirmed.filter(r=>r.fecha_reconocimiento===lastDate);
  if(latest.some(r=>r.resultado==='no_superado'))return {key:'not_fit',label:'No apto para jugar',apto:false};
  if(latest.some(r=>r.resultado!=='superado'))return {key:'not_fit',label:'No apto para jugar',apto:false};
  const expiry=latest.map(r=>r.fecha_valido_hasta).sort()[0];
  if(!expiry||expiry<today)return {key:'expired',label:'Reconocimiento caducado',apto:false};
  const valid=medicalState({date:lastDate,expiry},today);
  return {...valid,apto:true,effectiveExpiry:expiry};
}
function remoteFederationReadiness(player){
  const payment=economicState(player);
  const checks=[
    {key:'data',label:'Datos personales validados',ok:remoteDataValidated(player),detail:remoteDataValidated(player)?'Validados por el club':'Pendientes de validación'},
    {key:'team',label:'Equipo asignado',ok:!!player?.assignment,detail:player?.assignment?(player.teamName||'Equipo asignado'):'Sin equipo asignado'},
    {key:'docs',label:'Documentación RFFM',ok:federationDocsComplete(player),detail:(()=>{const d=federationDocsProgress(player);return `${d.valid}/${d.total} requisitos validados`})()}
  ];
  if(currentRole!=='coach')checks.push({key:'payment',label:'Inscripción económicamente habilitada',ok:payment.ok,warning:!!payment.warning,detail:payment.detail});
  const met=checks.filter(x=>x.ok).length,total=checks.length,pct=total?Math.round(met*100/total):0;
  return {checks,met,total,pct,isReady:met===total};
}
function readinessProgressHtml(player){const r=remoteFederationReadiness(player),tabs={data:'data',team:'data',docs:'docs',medical:'medical',payment:'economic'};return `<div class="readiness-progress"><div class="docs-progress-head"><strong>Preparación de ficha · ${r.pct}%</strong><span>${r.met} de ${r.total} requisitos cumplidos</span></div><div class="docs-progress-track"><span style="width:${r.pct}%"></span></div><div class="readiness-list">${r.checks.map(c=>`<div class="readiness-item tab-jump ${c.ok?(c.warning?'warning':'ok'):'missing'}" data-jump-tab="${tabs[c.key]||'summary'}" role="button" tabindex="0"><span>${c.ok?(c.warning?'⚠':'✓'):'✕'} ${esc(c.label)}</span><small>${esc(c.detail)}</small></div>`).join('')}</div>${r.isReady?'<div class="readiness-ready">✓ Preparación federativa completa.</div>':'<div class="readiness-note">Los requisitos federativos pendientes bloquean “Listo para federar”.</div>'}<div class="readiness-note">Aptitud médica para jugar (independiente de la ficha): <strong>${esc(remoteMedicalEvaluation(player).label)}</strong>.</div></div>`}
function federationProgressHtml(player,compact=false){const p=federationDocsProgress(player);return `<div class="docs-progress ${compact?'compact':''}"><div class="docs-progress-head"><strong>Documentación RFFM · ${p.pct}%</strong><span>${p.valid} de ${p.total} requisitos validados</span></div><div class="docs-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct}"><span style="width:${p.pct}%"></span></div></div>`}
function renderFamilyDocumentsSummary(){
  const box=$('#familyDocumentsList');if(!box)return;
  const enrolled=remoteFamilyPlayers.filter(p=>!!p.inscription);
  box.innerHTML=enrolled.length?enrolled.map(p=>{const pr=federationDocsProgress(p),corrections=familyAttentionFor(p).filter(a=>a.kind==='fed_requirement');return `<article class="player-card"><div class="row"><div><h3>${esc(p.name)}</h3><div class="meta">${esc(p.categoryName)} · ${pr.valid}/${pr.total} requisitos validados</div></div><span class="status ${federationDocsComplete(p)?'complete':'pending'}">${federationDocsComplete(p)?'✓ Completa':pr.pct+'%'}</span></div>${federationProgressHtml(p,true)}${corrections.length?`<p class="family-document-corrections" role="status">⚠ ${corrections.length} ${corrections.length===1?'requisito requiere':'requisitos requieren'} subsanación.</p>`:''}<button type="button" class="secondary small manage-docs-summary" data-id="${esc(p.id)}" aria-disabled="false" onclick="openDocumentManager(this.dataset.id)">Abrir documentación</button></article>`}).join(''):'<div class="empty-card">No hay jugadores con inscripción activa en esta temporada.</div>';
}

function federationUploadForm(player,req,labelText){
  const subtype=req.codigo==='identidad_rffm'?`<label>Tipo de documento<select class="doc-subtype" data-req="${req.id}"><option value="dni">DNI</option><option value="nie">NIE</option><option value="pasaporte">Pasaporte</option><option value="partida_nacimiento">Partida de nacimiento</option><option value="libro_familia">Libro de Familia</option></select></label>`:'';
  const accept=req.codigo==='foto_jugador'?'image/jpeg,image/png,image/webp':'image/jpeg,image/png,image/webp,application/pdf';
  return `<div class="doc-upload replacement-upload ${subtype?'has-subtype':'no-subtype'}" data-replacement="${req.id}">${subtype}<label class="doc-file-field">${esc(labelText)}<input type="file" class="doc-file" data-req="${req.id}" accept="${accept}"></label><button type="button" class="primary small upload-fed-doc" data-req="${req.id}" data-player="${player.id}">Subir</button></div>`;
}
function documentRequirementHtml(player,req,mode='family'){
  const doc=currentFedDoc(player,req);
  const effectiveReq=(doc&&req.estado==='pendiente')?{...req,estado:'aportado'}:req;
  const [cls,label]=federationReqState(effectiveReq);const rejected=req.estado==='rechazado',newVersion=req.estado==='nueva_version_solicitada',declared=req.estado==='declarado_realizado';
  let action='';
  if(mode==='family'&&req.requiere_archivo){
    if(!doc){
      action=federationUploadForm(player,req,'Adjuntar archivo');
    }else if(rejected){
      action=federationUploadForm(player,req,'Aportar documento corregido');
    }else if(newVersion){
      action=`<div class="document-delivered is-review"><div><strong>↻ El club solicita una nueva versión</strong><div class="meta">El documento validado anterior permanece disponible hasta que aportes la nueva versión.</div></div><div class="document-actions"><button type="button" class="secondary tiny view-family-fed-doc" data-path="${esc(doc.storage_path)}">Ver versión validada</button></div></div>${federationUploadForm(player,req,'Aportar nueva versión')}`;
    }else if(req.estado==='validado'){
      action=`<div class="document-delivered is-valid"><div><strong>✓ Validado por el club</strong><div class="meta">Documento aceptado y bloqueado. Solo podrá sustituirse si el club solicita una nueva versión.</div></div><div class="document-actions"><button type="button" class="secondary tiny view-family-fed-doc" data-path="${esc(doc.storage_path)}">Ver documento</button></div></div>`;
    }else{
      action=`<div class="document-delivered is-review"><div><strong>✓ Documento aportado</strong><div class="meta">Pendiente de revisión por el club. Puedes sustituirlo mientras no haya sido validado.</div></div><div class="document-actions"><button type="button" class="secondary tiny view-family-fed-doc" data-path="${esc(doc.storage_path)}">Ver documento</button><button type="button" class="secondary tiny replace-fed-doc" data-req="${req.id}">Sustituir documento</button></div></div><div class="replacement-panel" data-replacement-panel="${req.id}" hidden>${federationUploadForm(player,req,'Seleccionar nuevo archivo')}</div>`;
    }
  }else if(mode==='family'&&!req.requiere_archivo){
    if(req.estado==='validado'){
      action=`<div class="document-delivered is-valid"><div><strong>✓ Verificado por el club</strong><div class="meta">El club ha comprobado este requisito en la RFFM.</div></div></div>`;
    }else if(declared){
      action=`<div class="document-delivered is-review"><div><strong>✓ Comunicado al club</strong><div class="meta">Has indicado que este paso ya está realizado en la RFFM. Queda pendiente de comprobación por el club.${req.declarado_realizado_at?` Comunicado el ${esc(fmt(req.declarado_realizado_at.slice(0,10)))}`:''}</div></div></div>`;
    }else{
      const txt=req.codigo==='autorizacion_tutor'?'Ya he realizado la autorización en RFFM':'Ya he realizado la firma en RFFM';
      const intro=req.codigo==='autorizacion_tutor'?'La autorización del padre, madre o tutor se realiza en el circuito de la RFFM.':'La firma online de la licencia se realiza en el circuito de la RFFM.';
      action=`<div class="rffm-external-step"><div class="meta">${intro} Cuando esté realizada, comunícalo al club para que pueda comprobarla.</div><button type="button" class="primary small declare-rffm-done" data-req="${req.id}">${rejected?'✓ Ya lo he subsanado en RFFM':'✓ '+txt}</button></div>`;
    }
  }
  const fileLine=doc?`<div class="meta doc-file-name">${esc(doc.nombre_original)}${doc.subtipo?' · '+esc(identitySubtypeLabel(doc.subtipo)):''}</div>`:'';
  const reason=rejected&&req.motivo_rechazo?`<div class="family-alert document-rejection"><strong>${req.requiere_archivo?'Documento rechazado':'No verificado por el club'}</strong><p>${esc(req.motivo_rechazo)}</p></div>`:'';
  const newReason=newVersion&&req.motivo_nueva_version?`<div class="family-alert"><strong>Nueva versión solicitada por el club</strong><p>${esc(req.motivo_nueva_version)}</p></div>`:'';
  return `<div class="federation-requirement" data-document-requirement="${esc(req.id)}" tabindex="-1"><div class="row"><div><strong>${esc(req.nombre)}</strong>${fileLine}</div><span class="status ${cls}">${esc(label)}</span></div>${reason}${newReason}${action}</div>`;
}
function renderDocumentManagerPlayer(p){
  const modal=$('#documentModal'),name=$('#documentPlayerName'),meta=$('#documentPlayerMeta'),list=$('#documentRequirementsList');
  if(!modal||!name||!meta||!list){console.error('Gestor documental incompleto en el DOM',{modal,name,meta,list});return false;}
  name.textContent=p.name;meta.textContent=`${p.categoryName} · ${dbActiveSeason()?.name||''}`;
  list.innerHTML=federationProgressHtml(p)+(p.requirements||[]).map(r=>documentRequirementHtml(p,r,'family')).join('')||'<div class="empty-card">No se han inicializado requisitos documentales.</div>';
  list.querySelectorAll('.upload-fed-doc').forEach(b=>b.onclick=()=>uploadFederationDocument(p,b.dataset.req,b));
  list.querySelectorAll('.replace-fed-doc').forEach(b=>b.onclick=()=>{const panel=list.querySelector(`[data-replacement-panel="${b.dataset.req}"]`);if(panel)panel.hidden=!panel.hidden});
  list.querySelectorAll('.view-family-fed-doc').forEach(b=>b.onclick=async()=>{try{await openFederationDocument(b.dataset.path)}catch(err){showAppMessage(`No se puede abrir: ${err.message||err}`)}});
  list.querySelectorAll('.declare-rffm-done').forEach(b=>b.onclick=()=>declareRffmRequirementDone(p,b.dataset.req,b));
  return true;
}
async function openDocumentManager(playerId){
  const p=remoteFamilyPlayers.find(x=>x.id===playerId);
  if(!p){showAppMessage('No se ha podido localizar al jugador para abrir su documentación.');return;}
  const modal=$('#documentModal');
  if(!renderDocumentManagerPlayer(p)||!modal){showAppMessage('No se puede abrir la documentación porque falta el panel documental en esta versión.');return;}
  if(!modal.open)modal.showModal();
}
async function uploadFederationDocument(player,reqId,button){
  const req=player.requirements.find(r=>r.id===reqId);
  const form=button.closest('.doc-upload');
  const input=form?.querySelector(`.doc-file[data-req="${reqId}"]`);
  const file=input?.files?.[0];
  if(!req||!file){showAppMessage('Selecciona un archivo.');return}
  if(file.size>5*1024*1024){showAppMessage('El archivo supera 5 MB.');return}
  const subtype=req.codigo==='identidad_rffm'?(form?.querySelector(`.doc-subtype[data-req="${reqId}"]`)?.value||'dni'):null;
  const ext=(file.name.split('.').pop()||'bin').replace(/[^a-z0-9]/gi,'').toLowerCase();
  const path=`${player.inscription.id}/${req.codigo}/${crypto.randomUUID()}.${ext}`;
  const old=button.textContent;button.disabled=true;button.textContent='Subiendo…';
  try{
    const up=await sb.storage.from('documentacion-federativa').upload(path,file,{contentType:file.type||undefined,upsert:false});if(up.error)throw up.error;
    const {data:newDocId,error}=await sb.rpc('registrar_documento_federativo',{p_requisito_id:reqId,p_storage_path:path,p_nombre_original:file.name,p_mime_type:file.type||null,p_subtipo:subtype});
    if(error){await sb.storage.from('documentacion-federativa').remove([path]);throw error}

    // Actualización optimista: la nueva versión debe verse inmediatamente,
    // incluso antes de completar la recarga desde Supabase.
    (player.fedDocs||[]).forEach(d=>{if(d.requisito_id===reqId&&d.estado!=='sustituido')d.estado='sustituido'});
    player.fedDocs=player.fedDocs||[];
    player.fedDocs.unshift({id:newDocId,requisito_id:reqId,inscripcion_id:player.inscription.id,storage_path:path,nombre_original:file.name,mime_type:file.type||null,subtipo:subtype,estado:'aportado',aportado_at:new Date().toISOString()});
    req.current_documento_id=newDocId;req.estado='aportado';req.motivo_rechazo=null;req.motivo_nueva_version=null;req.nueva_version_solicitada_at=null;
    if(input)input.value='';
    renderDocumentManagerPlayer(player);

    // Sincronización autoritativa desde BD. No se vuelve a llamar showModal(),
    // porque el diálogo ya está abierto y eso podía interrumpir el refresco.
    try{
      await loadRemoteFamilyData();
      renderRemoteFamily();
      const fresh=remoteFamilyPlayers.find(x=>x.id===player.id);
      if(fresh)renderDocumentManagerPlayer(fresh);
    }catch(syncErr){
      console.warn('Documento guardado; no se pudo refrescar inmediatamente desde Supabase',syncErr);
    }
    showAppMessage('Documento aportado correctamente. Queda pendiente de revisión por el club y puedes sustituirlo mientras no sea validado.');
  }catch(err){showAppMessage(`No se ha podido subir el documento: ${err.message||err}`)}finally{button.disabled=false;button.textContent=old}
}
async function openFederationDocument(path){const {data,error}=await sb.storage.from('documentacion-federativa').createSignedUrl(path,300);if(error)throw error;const a=document.createElement('a');a.href=data.signedUrl;a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove()}
async function declareRffmRequirementDone(player,reqId,button){
  const req=player.requirements.find(r=>r.id===reqId);if(!req)return;
  if(!await showAppConfirm({message:'¿Confirmas que este paso ya se ha realizado en la RFFM? El club deberá comprobarlo antes de validarlo.'}))return;
  const old=button.textContent;button.disabled=true;button.textContent='Comunicando…';
  try{const {error}=await sb.rpc('declarar_requisito_rffm_realizado',{p_requisito_id:reqId});if(error)throw error;await loadRemoteFamilyData();renderRemoteFamily();const fresh=remoteFamilyPlayers.find(x=>x.id===player.id);if(fresh)await openDocumentManager(fresh.id);showAppMessage('Comunicado al club. Queda pendiente de verificación.')}catch(err){showAppMessage(`No se ha podido comunicar el requisito: ${err.message||err}`)}finally{button.disabled=false;button.textContent=old}
}
function renderAdminFederationRequirements(v){
  const box=$('#adminFederationRequirements');if(!box)return;const canManage=can('players.manage');
  box.innerHTML=federationProgressHtml(v)+(v.requirements||[]).map(req=>{const [cls,label]=federationReqState(req),doc=currentFedDoc(v,req);const actions=[];if(doc)actions.push(`<button type="button" class="secondary tiny view-fed-doc" data-path="${esc(doc.storage_path)}">Ver documento</button>`);if(canManage&&req.estado==='aportado')actions.push(`<button type="button" class="primary tiny validate-fed-req" data-id="${req.id}">Validar</button>`,`<button type="button" class="return-button tiny reject-fed-req" data-id="${req.id}">Rechazar</button>`);if(canManage&&req.estado==='declarado_realizado'&&!req.requiere_archivo)actions.push(`<button type="button" class="primary tiny validate-fed-req" data-id="${req.id}">Verificar y validar</button>`,`<button type="button" class="return-button tiny reject-fed-req" data-id="${req.id}">No se ha podido verificar</button>`);if(canManage&&req.estado==='validado'&&req.requiere_archivo)actions.push(`<button type="button" class="secondary tiny request-new-fed-doc" data-id="${req.id}">Solicitar nueva versión</button>`);if(canManage&&req.estado==='validado'&&!req.requiere_archivo)actions.push(`<button type="button" class="secondary tiny change-fed-req" data-id="${req.id}">Cambiar validación</button>`);const waiting=req.estado==='rechazado'?`<div class="meta">${req.requiere_archivo?'Esperando documento corregido de la familia.':'Esperando que tutor/jugador comunique de nuevo la realización en RFFM.'}</div>`:req.estado==='nueva_version_solicitada'?'<div class="meta">Esperando la nueva versión solicitada.</div>':req.estado==='pendiente'&&!req.requiere_archivo?'<div class="meta">Pendiente de que tutor/jugador indique que lo ha realizado en la RFFM.</div>':req.estado==='declarado_realizado'?`<div class="meta">Tutor/jugador indica realizado${req.declarado_realizado_at?` el ${esc(fmt(req.declarado_realizado_at.slice(0,10)))}`:''}. Pendiente de comprobación por el club.</div>`:'';return `<div class="federation-requirement" data-document-requirement="${esc(req.id)}" tabindex="-1"><div class="row"><div><strong>${esc(req.nombre)}</strong>${doc?`<div class="meta">${esc(doc.nombre_original)}${doc.subtipo?' · '+esc(identitySubtypeLabel(doc.subtipo)):''}</div>`:''}${req.motivo_rechazo?`<div class="meta return-note">Motivo del rechazo: ${esc(req.motivo_rechazo)}</div>`:''}${req.motivo_nueva_version?`<div class="meta return-note">Nueva versión solicitada: ${esc(req.motivo_nueva_version)}</div>`:''}${waiting}</div><span class="status ${cls}">${esc(label)}</span></div><div class="workflow-actions">${actions.join('')}</div></div>`}).join('')||'<div class="meta">No hay requisitos inicializados.</div>';
  $$('.view-fed-doc').forEach(b=>b.onclick=async()=>{try{await openFederationDocument(b.dataset.path)}catch(err){showAppMessage(`No se puede abrir: ${err.message||err}`)}});
  $$('.validate-fed-req').forEach(b=>b.onclick=()=>reviewFederationRequirement(v,b.dataset.id,'validado'));
  $$('.reject-fed-req').forEach(b=>b.onclick=()=>reviewFederationRequirement(v,b.dataset.id,'rechazado'));
  $$('.change-fed-req').forEach(b=>b.onclick=()=>changeFederationValidation(v,b.dataset.id));
  $$('.request-new-fed-doc').forEach(b=>b.onclick=()=>requestNewFederationVersion(v,b.dataset.id));
}
async function reviewFederationRequirement(v,reqId,state){
  let reason=null;if(state==='rechazado'){if(!await showAppConfirm({message:'¿Confirmas que el club no ha podido verificar este trámite en la RFFM? El requisito volverá a la familia/jugador para que pueda revisarlo y comunicarlo de nuevo.',tone:'warning'}))return;reason=await showAppPrompt('Indica qué debe revisar la familia/jugador antes de volver a comunicarlo:');if(!reason?.trim())return}
  try{const {error}=await sb.rpc('revisar_requisito_federativo',{p_requisito_id:reqId,p_estado:state,p_motivo:reason});if(error)throw error;await renderRemoteClub();await openRemoteAdminPlayer(v.id)}catch(err){showAppMessage(`No se ha podido revisar el requisito: ${err.message||err}`)}
}
async function changeFederationValidation(v,reqId){
  const reason=await showAppPrompt('Indica el motivo por el que se cambia una validación ya realizada. La familia lo verá en su ficha:');if(!reason?.trim())return;
  if(!await showAppConfirm({message:'¿Cambiar este requisito de Validado a Rechazado? Esta acción quedará visible para la familia.',tone:'warning'}))return;
  try{const {error}=await sb.rpc('revisar_requisito_federativo',{p_requisito_id:reqId,p_estado:'rechazado',p_motivo:reason.trim()});if(error)throw error;await renderRemoteClub();await openRemoteAdminPlayer(v.id)}catch(err){showAppMessage(`No se ha podido cambiar la validación: ${err.message||err}`)}
}
async function requestNewFederationVersion(v,reqId){
  const reason=await showAppPrompt('Indica por qué el club solicita una nueva versión. La familia verá este motivo:');if(!reason?.trim())return;
  if(!await showAppConfirm({message:'¿Solicitar una nueva versión de este documento validado? La versión actual seguirá conservada hasta que la familia aporte la nueva.'}))return;
  try{const {error}=await sb.rpc('solicitar_nueva_version_requisito',{p_requisito_id:reqId,p_motivo:reason.trim()});if(error)throw error;await renderRemoteClub();await openRemoteAdminPlayer(v.id)}catch(err){showAppMessage(`No se ha podido solicitar una nueva versión: ${err.message||err}`)}
}
// PERF-01A diagnostic: explicit DEVELOP opt-in; phase timings only (no identifiers or payloads).
const PERF01A_TRACE=window.YEBENES_ENVIRONMENT==='develop'&&new URLSearchParams(location.search).get('perf01a_trace')==='1';
function perf01aCheckpoint(trace,label){
  if(!trace)return;
  const now=performance.now();
  console.info('[PERF01A-TRACE]',trace.mode,label,Math.round(now-trace.last)+'ms',
    'elapsed='+Math.round(now-trace.start)+'ms');
  trace.last=now;
}
function perf01aStart(mode){
  if(!PERF01A_TRACE)return null;
  const now=performance.now();return {mode,start:now,last:now};
}

// PERF-01: coalesce equivalent in-flight reads without exposing partially loaded state.
let clubLoadInFlight=null;
let clubLoadSerial=0;
let clubRenderSerial=0;
function clubDataSeason(){return activeClubViewId()==='clubView'?fichasManagementSeason():dbActiveSeason();}
function clubLoadContextKey(){
  return [identityContextGeneration,currentUser?.authUserId||currentUser?.id||'',currentRole||'',clubDataSeason()?.id||''].join('|');
}
function loadRemoteClubData(){
  const key=clubLoadContextKey();
  if(clubLoadInFlight?.key===key)return clubLoadInFlight.promise;
  const serial=++clubLoadSerial;
  const promise=loadRemoteClubDataSnapshot(key,serial);
  clubLoadInFlight={key,promise};
  promise.finally(()=>{if(clubLoadInFlight?.promise===promise)clubLoadInFlight=null}).catch(()=>{});
  return promise;
}
// Snapshot-local indexes keep source ordering and first-match semantics.
function buildRemoteClubSnapshotIndexes({repRows,assignRows,reqRows,fedDocRows,medicalRows,appointmentRows,notificationRows,paymentRows,dbTeams,economicRows,economicConfigRows,clubberRows}){
  const groupBy=(rows,key)=>{const index=new Map();for(const row of rows||[]){const id=row[key];if(!index.has(id))index.set(id,[]);index.get(id).push(row)}return index};
  const repByPlayer=groupBy(repRows,'jugador_id'),assignByInscription=groupBy(assignRows,'inscripcion_id');
  const reqByInscription=groupBy(reqRows,'inscripcion_id'),fedDocsByInscription=groupBy(fedDocRows,'inscripcion_id');
  const medicalByPlayer=groupBy(medicalRows,'jugador_id'),appointmentsByPlayer=groupBy(appointmentRows,'jugador_id');
  const notificationsByAppointment=groupBy(notificationRows,'cita_id'),paymentsByInscription=groupBy(paymentRows,'inscripcion_id');
  const teamById=new Map(dbTeams.map(t=>[t.id,t]));
  const economicByInscription=new Map();for(const e of economicRows){if(!economicByInscription.has(e.inscripcion_id))economicByInscription.set(e.inscripcion_id,e)}
  const economicConfigByTeam=new Map();for(const c of economicConfigRows){if(!economicConfigByTeam.has(c.equipo_id))economicConfigByTeam.set(c.equipo_id,c)}
  const clubberByPlayer=new Map(),clubberByTutor=new Map();for(const c of clubberRows){if(c.tipo==='deportista'&&!clubberByPlayer.has(c.jugador_id))clubberByPlayer.set(c.jugador_id,c);if(c.tipo==='tutor'&&!clubberByTutor.has(c.persona_id))clubberByTutor.set(c.persona_id,c)}
  return {repByPlayer,assignByInscription,reqByInscription,fedDocsByInscription,medicalByPlayer,appointmentsByPlayer,notificationsByAppointment,paymentsByInscription,teamById,economicByInscription,economicConfigByTeam,clubberByPlayer,clubberByTutor};
}

// Snapshot-only lookup of optional economic and Cluber relations; no additional data access.
function resolveRemoteClubSnapshotRelations({ins,assignment,rep,playerId,economicByInscription,economicConfigByTeam,paymentsByInscription,clubberByPlayer,clubberByTutor}){
  const economic=ins?economicByInscription.get(ins.id)||null:null;
  const economicConfig=assignment?economicConfigByTeam.get(assignment.equipo_id)||null:null;
  const payments=ins?paymentsByInscription.get(ins.id)||[]:[];
  const clubberPlayer=clubberByPlayer.get(playerId)||null;
  const clubberTutor=rep?clubberByTutor.get(rep.representante_persona_id)||null:null;
  return {economic,economicConfig,payments,clubberPlayer,clubberTutor};
}

async function loadRemoteClubDataSnapshot(loadKey,loadSerial){
  const perfTrace=perf01aStart('legacy');
  const loadGeneration=identityContextGeneration,loadRole=currentRole;
  if(!sb||!currentUser||!canAny('players.read_all','players.read_assigned','medical.read_all','medical.read_assigned'))return remoteClubPlayers;
  if(loadGeneration!==identityContextGeneration||loadRole!==currentRole)return remoteClubPlayers;
  const needsAssignedScope=!canAny('players.read_all','medical.read_all')&&canAny('players.read_assigned','medical.read_assigned');
  if(needsAssignedScope&&!dbCoachesLoaded){
    await loadSupabaseCoaches();
    if(loadGeneration!==identityContextGeneration||loadRole!==currentRole)return remoteClubPlayers;
  }
  const season=clubDataSeason();if(!season)return remoteClubPlayers;
  const {data:insRows,error:insErr}=await sb.from('inscripciones').select('id,jugador_id,temporada_id,categoria_id,fecha_solicitud,estado,observaciones,perf01a_revision,documento_identidad_usado_id,representacion_usada_id').eq('temporada_id',season.id);
  if(insErr)throw insErr;if((insRows||[]).length>=1000)throw new Error('Fichas legado: más de 999 inscripciones; habilitar lector paginado FAST');perf01aCheckpoint(perfTrace,'inscripciones');
  const cancelledIds=activeClubViewId()==='clubView'&&can('players.read_all')?(insRows||[]).filter(i=>i.estado==='cancelada').map(i=>i.id):[];
  const cancelHistory=cancelledIds.length?await fichasReadBatched('historico_estados_inscripcion','id,inscripcion_id,estado_anterior,estado_nuevo','inscripcion_id',cancelledIds):[];
  const validatedBeforeCancel=new Set();
  for(const [id,events] of fichasGroupBy(cancelHistory,'inscripcion_id')){
    if(fichasWasValidatedBeforeCancellation(events))validatedBeforeCancel.add(id);
  }
  const playerIds=[...new Set((insRows||[]).map(x=>x.jugador_id))];
  if(!playerIds.length){
    if(loadKey===clubLoadContextKey()&&loadSerial===clubLoadSerial){
      remoteClubPlayers=[];remoteMedicalRows=[];remoteMedicalAppointments=[];
    }
    return remoteClubPlayers;
  }
  const {data:playerRows,error:pErr}=await sb.from('jugadores').select('id,persona_id,activo,fecha_alta,fecha_baja,motivo_baja,perf01a_revision').in('id',playerIds);if(pErr)throw pErr;perf01aCheckpoint(perfTrace,'jugadores');
  const personIds=[...new Set((playerRows||[]).map(x=>x.persona_id))];
  let personRows=[];
  const assignedIdentityOnly=!can('players.read_all')&&can('players.read_assigned');
  if(personIds.length&&assignedIdentityOnly){
    const {data,error}=await sb.rpc('identidad_jugadores_asignados',{p_jugador_ids:playerIds});
    if(error)throw error;
    personRows=(data||[]).map(x=>({id:x.persona_id,nombre:x.nombre,primer_apellido:x.primer_apellido,segundo_apellido:x.segundo_apellido,fecha_nacimiento:null,email_contacto:null,telefono:null}));
  }else if(personIds.length){
    const {data,error}=await sb.from('personas').select('id,nombre,primer_apellido,segundo_apellido,fecha_nacimiento,email_contacto,telefono').in('id',personIds);
    if(error)throw error;
    personRows=data||[];
  }
  perf01aCheckpoint(perfTrace,'identidad_personas');
  let clubIdentityRows=[];if(personIds.length&&can('players.manage')){const ir=await sb.from('documentos_identidad').select('persona_id,tipo,numero,es_principal,activo,created_at').in('persona_id',personIds).eq('activo',true).order('created_at',{ascending:false});if(!ir.error)clubIdentityRows=ir.data||[];}
  const {data:repRows,error:repErr}=await sb.from('representaciones_jugador').select('id,jugador_id,representante_persona_id,fecha_desde,fecha_hasta,motivo_alta,motivo_fin,excepcion_representacion_adulto').in('jugador_id',playerIds);if(repErr)throw repErr;perf01aCheckpoint(perfTrace,'representaciones');
  const repPersonIds=[...new Set((repRows||[]).map(x=>x.representante_persona_id).filter(Boolean))];
  const {data:repPersons,error:repPersonErr}=repPersonIds.length&&can('players.manage')?await sb.from('personas').select('id,nombre,primer_apellido,segundo_apellido').in('id',repPersonIds):{data:[],error:null};if(repPersonErr)throw repPersonErr;
  perf01aCheckpoint(perfTrace,'representantes');
  const insIds=(insRows||[]).map(x=>x.id);
  const {data:assignRows,error:aErr}=insIds.length?await sb.from('asignaciones_jugador_equipo').select('id,inscripcion_id,equipo_id,fecha_desde,fecha_hasta,motivo_cambio').in('inscripcion_id',insIds):{data:[],error:null};if(aErr)throw aErr;perf01aCheckpoint(perfTrace,'asignaciones');
  const reqRows=await loadCompleteRemoteFederationRequirements(insIds);
  perf01aCheckpoint(perfTrace,'requisitos');
  const {data:fedDocRows,error:fedDocErr}=insIds.length?await sb.from('documentos_federativos').select('id,requisito_id,inscripcion_id,storage_path,nombre_original,mime_type,subtipo,estado,motivo_rechazo,aportado_at,revisado_at').in('inscripcion_id',insIds).order('aportado_at',{ascending:false}):{data:[],error:null};if(fedDocErr)throw fedDocErr;perf01aCheckpoint(perfTrace,'documentos_federativos');
  const {data:medicalRows,error:mErr}=await sb.from('reconocimientos_medicos').select(['admin','club'].includes(currentRole)?'id,jugador_id,fecha_reconocimiento,fecha_valido_hasta,fecha_validacion_rffm,resultado,centro_medico,observaciones,created_at':'id,jugador_id,fecha_reconocimiento,fecha_valido_hasta,fecha_validacion_rffm,centro_medico,observaciones,created_at').in('jugador_id',playerIds).order('fecha_reconocimiento',{ascending:false});if(mErr)throw mErr;perf01aCheckpoint(perfTrace,'reconocimientos');
  if(loadGeneration!==identityContextGeneration||loadRole!==currentRole)return remoteClubPlayers;
  const loadedMedicalRows=medicalRows||[];
  const {data:appointmentRows,error:apptErr}=await sb.from('citas_reconocimiento_medico').select('id,jugador_id,fecha_hora,lugar,direccion,indicaciones,estado,comunicada_at,created_at,updated_at').in('jugador_id',playerIds).order('fecha_hora',{ascending:false});if(apptErr)throw apptErr;if(loadGeneration!==identityContextGeneration||loadRole!==currentRole)return remoteClubPlayers;const loadedMedicalAppointments=appointmentRows||[];perf01aCheckpoint(perfTrace,'citas');
  const appointmentIds=(appointmentRows||[]).map(x=>x.id);let notificationRows=[];
  if(appointmentIds.length&&can('medical.manage')){const nr=await sb.from('notificaciones_salida').select('id,cita_id,destinatario_tipo,destinatario_email,estado,intentos,enviado_at,ultimo_error,created_at').in('cita_id',appointmentIds).order('created_at',{ascending:false});if(!nr.error)notificationRows=nr.data||[];}
  perf01aCheckpoint(perfTrace,'notificaciones');
  let economicRows=[],paymentRows=[],clubberRows=[],economicConfigRows=[];
  if(can('players.manage')&&insIds.length){
    const [er,pr,cr]=await Promise.all([
      sb.from('situacion_economica_inscripcion').select('inscripcion_id,configuracion_id,equipo_id,importe_total,importe_pagado,estado_economico,fraccionamiento_clubber_validado,fecha_validacion_fraccionamiento,validado_fraccionamiento_por,origen_validacion_fraccionamiento,apto_para_ficha').in('inscripcion_id',insIds),
      sb.from('pagos_inscripcion').select('id,inscripcion_id,importe,metodo,fecha_pago,estado,referencia_externa,clubber_pago_id,observaciones,created_at').in('inscripcion_id',insIds).order('fecha_pago',{ascending:false}),
      sb.from('configuracion_economica_equipo').select('id,temporada_id,equipo_id,importe_inscripcion,admite_fraccionamiento,requiere_pago_ficha,observaciones').eq('temporada_id',season.id)
    ]);
    if(er.error)throw er.error;if(pr.error)throw pr.error;if(cr.error)throw cr.error;economicRows=er.data||[];paymentRows=pr.data||[];economicConfigRows=cr.data||[];
    const vr=await sb.from('vinculos_clubber').select('id,tipo,persona_id,jugador_id,clubber_id,activo').eq('activo',true);if(!vr.error)clubberRows=vr.data||[];
  }
  perf01aCheckpoint(perfTrace,'economia_y_clubber');
  const clubIdentityByPerson=new Map();for(const d of clubIdentityRows){if(!clubIdentityByPerson.has(d.persona_id)||d.es_principal)clubIdentityByPerson.set(d.persona_id,d)}
  const personsById=new Map((personRows||[]).map(x=>[x.id,x])),repPersonsById=new Map((repPersons||[]).map(x=>[x.id,x])),insByPlayer=new Map((insRows||[]).map(x=>[x.jugador_id,x]));
  const {repByPlayer,assignByInscription,reqByInscription,fedDocsByInscription,medicalByPlayer,appointmentsByPlayer,notificationsByAppointment,paymentsByInscription,teamById,economicByInscription,economicConfigByTeam,clubberByPlayer,clubberByTutor}=buildRemoteClubSnapshotIndexes({repRows,assignRows,reqRows,fedDocRows,medicalRows,appointmentRows,notificationRows,paymentRows,dbTeams,economicRows,economicConfigRows,clubberRows});
  const today=isoToday();
  const loadedClubPlayers=(playerRows||[]).map(p=>{
    const person=personsById.get(p.persona_id)||{},ins=insByPlayer.get(p.id)||null;
    const hadEffectiveInscription=ins?validatedBeforeCancel.has(ins.id):false;
    const rep=(repByPlayer.get(p.id)||[]).filter(r=>(!r.fecha_desde||r.fecha_desde<=today)&&(!r.fecha_hasta||r.fecha_hasta>=today)).sort((a,b)=>String(b.fecha_desde||'').localeCompare(String(a.fecha_desde||'')))[0]||null;
    const repPerson=rep?repPersonsById.get(rep.representante_persona_id):null;const representationHistory=(repByPlayer.get(p.id)||[]).map(r=>{const rp=repPersonsById.get(r.representante_persona_id)||{};return {...r,representativeName:[rp.nombre,rp.primer_apellido,rp.segundo_apellido].filter(Boolean).join(' ')||'Representante'}});
    const assignment=ins?fichasAssignmentForSeason(assignByInscription.get(ins.id)||[],season):null;
    const team=assignment?teamById.get(assignment.equipo_id):null;
    const isAdult=!!person.fecha_nacimiento&&ageOn(person.fecha_nacimiento)>=18;const requirements=ins?(reqByInscription.get(ins.id)||[]).filter(r=>!(isAdult&&r.codigo==='autorizacion_tutor')):[];const fedDocs=ins?(fedDocsByInscription.get(ins.id)||[]):[];const docsComplete=requirements.length>0&&requirements.filter(r=>r.obligatorio).every(r=>r.estado==='validado');
    const medicalsForPlayer=(medicalByPlayer.get(p.id)||[]).slice().sort((a,b)=>String(b.fecha_reconocimiento||'').localeCompare(String(a.fecha_reconocimiento||'')));
    const latestRemoteMedical=medicalsForPlayer[0]||null;
    const appointments=(appointmentsByPlayer.get(p.id)||[]).slice().sort((a,b)=>String(b.fecha_hora||'').localeCompare(String(a.fecha_hora||'')));const appointment=appointments.find(a=>a.estado==='programada')||null;const appointmentNotifications=appointment?(notificationsByAppointment.get(appointment.id)||[]):[];const {economic,economicConfig,payments,clubberPlayer,clubberTutor}=resolveRemoteClubSnapshotRelations({ins,assignment,rep,playerId:p.id,economicByInscription,economicConfigByTeam,paymentsByInscription,clubberByPlayer,clubberByTutor});const identity=clubIdentityByPerson.get(p.persona_id)||null;return {id:p.id,personId:p.persona_id,name:[person.nombre,person.primer_apellido,person.segundo_apellido].filter(Boolean).join(' '),birth:person.fecha_nacimiento||'',playerEmail:person.email_contacto||'',playerPhone:person.telefono||'',childDocumentType:identity?.tipo||'',childDocumentNumber:identity?.numero||'',active:p.activo!==false,playerRevision:p.perf01a_revision,inscription:ins,hadEffectiveInscription,categoryName:ins?dbCategoryName(ins.categoria_id):'—',representation:rep,representationHistory,tutorName:assignedIdentityOnly?'—':(repPerson?[repPerson.nombre,repPerson.primer_apellido,repPerson.segundo_apellido].filter(Boolean).join(' '):(person.fecha_nacimiento&&ageOn(person.fecha_nacimiento)>=18?'Autorrepresentación':'Sin representante')),assignment,teamName:team?.name||'Sin equipo',requirements,fedDocs,docsLabel:docsComplete?'Completa':requirements.some(r=>r.estado==='rechazado'||r.estado==='nueva_version_solicitada')?'Revisar':requirements.some(r=>['aportado','declarado_realizado'].includes(r.estado))?'En revisión':'Pendiente',medicals:medicalsForPlayer,medical:latestRemoteMedical,appointments,appointment,appointmentNotifications,economic,economicConfig,payments,clubberPlayer,clubberTutor};
  });
  perf01aCheckpoint(perfTrace,'preparacion_modelo');
  if(loadGeneration!==identityContextGeneration||loadRole!==currentRole)return remoteClubPlayers;
  let scopedClubPlayers=loadedClubPlayers;
  const canReadAllPlayers=can('players.read_all');
  const canReadAssignedPlayers=can('players.read_assigned');
  if(!canReadAllPlayers&&canReadAssignedPlayers){
    const allowedTeams=new Set(activeProfileCoachAssignments().map(a=>a.teamId));
    scopedClubPlayers=scopedClubPlayers.filter(v=>v.assignment&&allowedTeams.has(v.assignment.equipo_id));
  }else if(!canReadAllPlayers&&!canReadAssignedPlayers){
    scopedClubPlayers=[];
  }
  if(loadGeneration!==identityContextGeneration||loadRole!==currentRole)return remoteClubPlayers;
  // Publish the complete snapshot atomically, and only for the latest context.
  if(loadKey!==clubLoadContextKey()||loadSerial!==clubLoadSerial)return remoteClubPlayers;
  remoteMedicalRows=loadedMedicalRows;
  remoteMedicalAppointments=loadedMedicalAppointments;
  if(can('players.manage'))dbEconomicConfigs=economicConfigRows;
  remoteClubPlayers=scopedClubPlayers;
  perf01aCheckpoint(perfTrace,'publicacion_snapshot');
  return remoteClubPlayers;
}

// PERF-01A FICHAS-LISTA-01: the active grant and effective capabilities are the only
// authorization inputs. 'club' is a preview rollout context, never a permission grant.
function canUseFastFichas(){
  return window.YEBENES_FICHAS_FAST_PREVIEW===true&&
    ['admin','club'].includes(currentRole)&&currentUser?.source==='supabase'&&!!activeProfileForRole()?.grantId&&
    can('players.read_all')&&can('players.manage')&&can('medical.read_all')&&can('economy.read_all');
}
function fichasListContextKey(){
  return [identityContextGeneration,currentUser?.authUserId||'',currentRole||'',
    activeProfileForRole()?.grantId||'',fichasManagementSeason()?.id||'',isoToday()].join('|');
}
function rosterListContextKey(){
  return [identityContextGeneration,currentUser?.authUserId||'',currentRole||'',
    activeProfileForRole()?.grantId||'',dbActiveSeason()?.id||'',isoToday()].join('|');
}
function fichasDetailFor(id){
  if(activeClubViewId()!=='clubView'){
    if(fichasDetail?.key===rosterListContextKey()&&fichasDetail.id===id)return fichasDetail.value;
    return remoteClubPlayers.find(v=>v.id===id)||null;
  }
  if(!canUseFastFichas())return remoteClubPlayers.find(v=>v.id===id)||null;
  return fichasDetail?.key===fichasListContextKey()&&fichasDetail?.id===id?fichasDetail.value:null;
}
function fichasRequireRows(result,label){
  if(result?.error)throw new Error(label+': '+String(result.error.message||result.error.code||'QUERY_ERROR'));
  return result?.data||[];
}
function fichasGroupBy(rows,key){
  const map=new Map();for(const row of rows){const id=row[key];if(!map.has(id))map.set(id,[]);map.get(id).push(row)}return map;
}
function fichasFirstBy(rows,key){
  const map=new Map();for(const row of rows)if(!map.has(row[key]))map.set(row[key],row);return map;
}
function loadFastFichasList(){
  const key=fichasListContextKey();
  if(fichasListInFlight?.key===key)return fichasListInFlight.promise;
  const serial=++fichasListSerial;
  const promise=loadFastFichasListSnapshot(key,serial);
  fichasListInFlight={key,promise};
  promise.finally(()=>{if(fichasListInFlight?.promise===promise)fichasListInFlight=null}).catch(()=>{});
  return promise;
}
function invalidateFichasRead(){
  fichasListSerial++;fichasListSnapshot=null;fichasListInFlight=null;
  fichasDetailSerial++;fichasDetail=null;fichasDetailStale=true;
  // A stale legacy load must not overwrite new data after a team assignment.
  clubLoadSerial++;clubLoadInFlight=null;remoteClubPlayers=[];
}
function fichasListReadCurrent(key,serial){
  return key===fichasListContextKey()&&serial===fichasListSerial;
}
function fichasActiveRepresentatives(rows){
  const active=new Map(),today=isoToday();
  for(const [id,reps] of fichasGroupBy(rows,'jugador_id')){
    const rep=reps.filter(r=>(!r.fecha_desde||r.fecha_desde<=today)&&(!r.fecha_hasta||r.fecha_hasta>=today))
      .sort((a,b)=>String(b.fecha_desde||'').localeCompare(String(a.fecha_desde||'')))[0]||null;
    if(rep)active.set(id,rep);
  }
  return active;
}
function fichasTutorName(repPerson,birth){
  if(repPerson)return [repPerson.nombre,repPerson.primer_apellido,repPerson.segundo_apellido].filter(Boolean).join(' ');
  return birth&&ageOn(birth)>=18?'Autorrepresentaci\u00f3n':'Sin representante';
}
function fichasBuildListRow(p,source){
  const person=source.persons.get(p.persona_id)||{},birth=person.fecha_nacimiento||'';
  const rep=source.reps.get(p.jugador_id)||null;
  const repPerson=rep?source.repPersons.get(rep.representante_persona_id):null;
  const adult=!!birth&&ageOn(birth)>=18;
  const historic=source.historical===true;
  const assignment=historic?(source.assignments.get(p.inscripcion_id)||null):
    (p.equipo_id?{id:p.asignacion_id,equipo_id:p.equipo_id}:null);
  const historicTeam=historic&&assignment?dbTeams.find(t=>t.id===assignment.equipo_id):null;
  return {id:p.jugador_id,personId:p.persona_id,
    name:[p.nombre,p.primer_apellido,p.segundo_apellido].filter(Boolean).join(' '),birth,active:p.jugador_activo!==false,
    inscription:{id:p.inscripcion_id,estado:p.inscripcion_estado,categoria_id:p.categoria_id},
    hadEffectiveInscription:source.validatedBeforeCancel?.has(p.inscripcion_id)===true,
    categoryName:p.categoria_nombre||dbCategoryName(p.categoria_id),assignment,teamName:historic?(historicTeam?.name||'Sin equipo'):(p.equipo_nombre||'Sin equipo'),
    representation:rep,tutorName:fichasTutorName(repPerson,birth),
    requirements:(source.requirements.get(p.inscripcion_id)||[]).filter(r=>!(adult&&r.codigo==='autorizacion_tutor')),
    medical:(source.medicals.get(p.jugador_id)||[])[0]||null,medicals:source.medicals.get(p.jugador_id)||[],
    economic:source.economics.get(p.inscripcion_id)||null,
    economicConfig:assignment?source.configs.get(assignment.equipo_id)||null:null};
}
const FICHAS_READ_PAGE_SIZE=400;
async function readAllFichasPages(label,makeQuery,isCurrent=()=>true){
  let total=null;const rows=[];
  for(let start=0;;start+=FICHAS_READ_PAGE_SIZE){
    const result=await makeQuery(start,start+FICHAS_READ_PAGE_SIZE-1);
    if(!isCurrent())return null;
    if(result?.error)throw result.error;
    if(!Array.isArray(result?.data)||!Number.isSafeInteger(result.count)||result.count<0)
      throw new Error('Fichas: conteo exacto ausente en '+label);
    if(total!==null&&total!==result.count)throw new Error('Fichas: cambió el conteo durante '+label);
    total=result.count;
    const expected=Math.min(FICHAS_READ_PAGE_SIZE,total-rows.length);
    if(result.data.length!==expected)throw new Error('Fichas: página incompleta en '+label);
    rows.push(...result.data);
    if(rows.length===total)return rows;
    if(start>200000)throw new Error('Fichas: exceso de páginas en '+label);
  }
}
async function fichasReadBatched(table,columns,key,ids,{sortKey='id',descending=false,isCurrent=()=>true}={}){
  const keys=[...new Set((ids||[]).filter(Boolean))];if(!keys.length)return [];
  const batches=[];for(let i=0;i<keys.length;i+=75)batches.push(keys.slice(i,i+75));
  const result=await Promise.all(batches.map(batch=>readAllFichasPages(table,(first,last)=>{
    let query=sb.from(table).select(columns,{count:'exact'}).in(key,batch)
      .order(sortKey,{ascending:!descending});
    if(sortKey!=='id'&&table!=='situacion_economica_inscripcion')query=query.order('id',{ascending:true});
    return query.range(first,last);
  },isCurrent)));
  return result.some(p=>p===null)?null:result.flat();
}
function fichasRejectLimitedLists(groups){
  if(groups.some(rows=>rows.length>=1000))throw new Error('Lectura en limite 1000: no publicar listado potencialmente incompleto');
}
async function fichasReadListRelations(part,season,isCurrent=()=>true){
  const ids=[...new Set(part.map(p=>p.jugador_id))],people=[...new Set(part.map(p=>p.persona_id))],
    inscriptions=[...new Set(part.map(p=>p.inscripcion_id))];
  if(ids.length!==part.length||inscriptions.length!==part.length)throw new Error('Participaciones duplicadas en listado rápido');
  const historical=fichasHistoricalSeason(season);
  const cancelled=part.filter(p=>p.inscripcion_estado==='cancelada').map(p=>p.inscripcion_id);
  const [persons,reps,requirements,medicals,economics,configs,assignments,cancellationHistory]=await Promise.all([
    fichasReadBatched('personas','id,fecha_nacimiento','id',people,{isCurrent}),
    fichasReadBatched('representaciones_jugador','id,jugador_id,representante_persona_id,fecha_desde,fecha_hasta,excepcion_representacion_adulto','jugador_id',ids,{isCurrent}),
    loadCompleteRemoteFederationRequirements(inscriptions),
    fichasReadBatched('reconocimientos_medicos','id,jugador_id,fecha_reconocimiento,fecha_valido_hasta,resultado','jugador_id',ids,{sortKey:'fecha_reconocimiento',descending:true,isCurrent}),
    fichasReadBatched('situacion_economica_inscripcion','inscripcion_id,equipo_id,importe_total,importe_pagado,estado_economico,fraccionamiento_clubber_validado,apto_para_ficha','inscripcion_id',inscriptions,{sortKey:'inscripcion_id',isCurrent}),
    readAllFichasPages('configuración económica',(first,last)=>sb.from('configuracion_economica_equipo')
      .select('id,temporada_id,equipo_id,importe_inscripcion,admite_fraccionamiento,requiere_pago_ficha',{count:'exact'})
      .eq('temporada_id',season.id).order('id',{ascending:true}).range(first,last),isCurrent),
    historical?fichasReadBatched('asignaciones_jugador_equipo','id,inscripcion_id,equipo_id,fecha_desde,fecha_hasta','inscripcion_id',inscriptions,{isCurrent}):Promise.resolve([]),
    cancelled.length?fichasReadBatched('historico_estados_inscripcion','id,inscripcion_id,estado_anterior,estado_nuevo','inscripcion_id',cancelled,{isCurrent}):Promise.resolve([])
  ]);
  if(!isCurrent()||[persons,reps,medicals,economics,configs,assignments,cancellationHistory].some(v=>v===null))return null;
  const activeReps=fichasActiveRepresentatives(reps),historicalAssignments=new Map();
  if(historical){for(const [id,rows] of fichasGroupBy(assignments,'inscripcion_id')){
    const assignment=fichasAssignmentForSeason(rows,season);if(assignment)historicalAssignments.set(id,assignment);
  }}
  const validatedBeforeCancel=new Set();
  for(const [id,events] of fichasGroupBy(cancellationHistory,'inscripcion_id')){
    if(fichasWasValidatedBeforeCancellation(events))validatedBeforeCancel.add(id);
  }
  // Fichas never loads tutors' names in the list. Only the authorized detail does.
  return {persons:fichasFirstBy(persons,'id'),reps:activeReps,repPersons:new Map(),historical,validatedBeforeCancel,
    assignments:historicalAssignments,requirements:fichasGroupBy(requirements,'inscripcion_id'),
    medicals:fichasGroupBy(medicals,'jugador_id'),economics:fichasFirstBy(economics,'inscripcion_id'),
    configs:fichasFirstBy(configs,'equipo_id')};
}

async function loadFastFichasListSnapshot(key,serial){
  const perfTrace=perf01aStart('fast-preview');
  const season=fichasManagementSeason(),grantId=activeProfileForRole()?.grantId;
  if(!sb||!season||!grantId||!canUseFastFichas())return null;
  const isCurrent=()=>fichasListReadCurrent(key,serial);
  const part=await readAllFichasPages('participación autorizada',(first,last)=>
    sb.rpc('participacion_autorizada_v1',{p_temporada_id:season.id,p_persona_rol_id:grantId},
      {count:'exact'}).order('jugador_id',{ascending:true}).range(first,last),isCurrent);
  if(!part||!isCurrent())return null;perf01aCheckpoint(perfTrace,'rpc_participaciones');
  if(!part.length){fichasListSnapshot={key,rows:[]};return fichasListSnapshot}
  const relations=await fichasReadListRelations(part,season,isCurrent);
  if(!relations)return null;
  perf01aCheckpoint(perfTrace,'relaciones');
  if(!fichasListReadCurrent(key,serial))return null;
  fichasListSnapshot={key,rows:part.map(p=>fichasBuildListRow(p,relations))};
  perf01aCheckpoint(perfTrace,'preparacion_modelo');
  return fichasListSnapshot;
}

// Only the selected player's complete state is hydrated on a row click. This
// preserves the old modal/actions without causing an all-player detail fetch.
function fichasParseDetailResponses(base,results){
  const [jr,ir,pr,dr,rr,ar,requirements,fr,mr,apr,er,par,vr]=results;
  const players=fichasRequireRows(jr,'jugador detalle'),inscriptions=fichasRequireRows(ir,'inscripcion detalle'),persons=fichasRequireRows(pr,'persona detalle'),
    identity=fichasRequireRows(dr,'identidad detalle'),representations=fichasRequireRows(rr,'representaciones detalle'),
    assignments=fichasRequireRows(ar,'asignaciones detalle'),fedDocs=fichasRequireRows(fr,'documentos detalle'),
    medicals=fichasRequireRows(mr,'rrmm detalle'),appointments=fichasRequireRows(apr,'citas detalle'),
    economics=fichasRequireRows(er,'economia detalle'),payments=fichasRequireRows(par,'pagos detalle'),
    clubberPlayer=fichasRequireRows(vr,'clubber detalle');
  if(players.length!==1||inscriptions.length!==1||persons.length!==1||players[0].persona_id!==base.personId||
      inscriptions[0].jugador_id!==base.id||inscriptions[0].temporada_id!==(activeClubViewId()==='clubView'?fichasManagementSeason():dbActiveSeason())?.id)
    throw new Error('Detalle no coincide con participacion autorizada');
  fichasRejectLimitedLists([identity,representations,assignments,fedDocs,medicals,appointments,economics,payments,clubberPlayer]);
  return {player:players[0],person:persons[0],ins:inscriptions[0],identity,representations,assignments,
    requirements,fedDocs,medicals,appointments,economics,payments,clubberPlayer};
}
function fichasFirstActiveRelation(rows){
  const today=isoToday();
  return rows.filter(r=>(!r.fecha_desde||r.fecha_desde<=today)&&(!r.fecha_hasta||r.fecha_hasta>=today))
    .sort((a,b)=>String(b.fecha_desde||'').localeCompare(String(a.fecha_desde||'')))[0]||null;
}
function fichasPrepareDetailRelations(d){
  const rep=fichasFirstActiveRelation(d.representations),assignment=fichasAssignmentForSeason(d.assignments);
  const med=[...d.medicals].sort((a,b)=>String(b.fecha_reconocimiento||'').localeCompare(String(a.fecha_reconocimiento||'')));
  const appointments=[...d.appointments].sort((a,b)=>String(b.fecha_hora||'').localeCompare(String(a.fecha_hora||'')));
  const doc=d.identity.reduce((a,item)=>!a||item.es_principal?item:a,null);
  return {...d,rep,assignment,medicalSorted:med,appointmentsSorted:appointments,appointment:appointments.find(a=>a.estado==='programada')||null,doc};
}
async function fichasReadDetailExtras(d){
  const repIds=[...new Set(d.representations.map(r=>r.representante_persona_id).filter(Boolean))];
  const [rr,nr,cr,cfg]=await Promise.all([
    repIds.length?sb.from('personas').select('id,nombre,primer_apellido,segundo_apellido').in('id',repIds):{data:[],error:null},
    d.appointment&&can('medical.manage')?sb.from('notificaciones_salida')
      .select('id,cita_id,destinatario_tipo,destinatario_email,estado,intentos,enviado_at,ultimo_error,created_at')
      .eq('cita_id',d.appointment.id).order('created_at',{ascending:false}):{data:[],error:null},
    d.rep?.representante_persona_id?sb.from('vinculos_clubber').select('id,tipo,persona_id,jugador_id,clubber_id,activo')
      .eq('persona_id',d.rep.representante_persona_id).eq('activo',true):{data:[],error:null},
    d.assignment?sb.from('configuracion_economica_equipo').select('id,temporada_id,equipo_id,importe_inscripcion,admite_fraccionamiento,requiere_pago_ficha,observaciones')
      .eq('temporada_id',d.ins.temporada_id).eq('equipo_id',d.assignment.equipo_id):{data:[],error:null}
  ]);
  // Notifications have a legacy best-effort contract, all other relations are required.
  const repPersons=fichasRequireRows(rr,'personas representante detalle');
  const notifications=nr?.error?[]:nr?.data||[];
  const clubberTutor=fichasRequireRows(cr,'clubber tutor'),configs=fichasRequireRows(cfg,'configuracion detalle');
  fichasRejectLimitedLists([repPersons,notifications,clubberTutor,configs]);
  return {repById:fichasFirstBy(repPersons,'id'),notifications,clubberTutor,config:configs[0]||null};
}
function fichasDocsLabel(req){
  if(req.length&&req.filter(r=>r.obligatorio).every(r=>r.estado==='validado'))return 'Completa';
  if(req.some(r=>r.estado==='rechazado'||r.estado==='nueva_version_solicitada'))return 'Revisar';
  if(req.some(r=>['aportado','declarado_realizado'].includes(r.estado)))return 'En revisión';
  return 'Pendiente';
}
function fichasBuildDetailModel(d,x){
  const repPerson=d.rep?x.repById.get(d.rep.representante_persona_id):null;
  const representationHistory=d.representations.map(r=>{const rp=x.repById.get(r.representante_persona_id)||{};
    return {...r,representativeName:[rp.nombre,rp.primer_apellido,rp.segundo_apellido].filter(Boolean).join(' ')||'Representante'};});
  const adult=!!d.person.fecha_nacimiento&&ageOn(d.person.fecha_nacimiento)>=18;
  const cleanReq=d.requirements.filter(r=>!(adult&&r.codigo==='autorizacion_tutor'));
  const team=d.assignment?dbTeams.find(t=>t.id===d.assignment.equipo_id):null;
  return {id:d.player.id,personId:d.person.id,
    name:[d.person.nombre,d.person.primer_apellido,d.person.segundo_apellido].filter(Boolean).join(' '),
    birth:d.person.fecha_nacimiento||'',playerEmail:d.person.email_contacto||'',playerPhone:d.person.telefono||'',
    childDocumentType:d.doc?.tipo||'',childDocumentNumber:d.doc?.numero||'',active:d.player.activo!==false,playerRevision:d.player.perf01a_revision,
    inscription:d.ins,categoryName:dbCategoryName(d.ins.categoria_id),representation:d.rep,representationHistory,
    tutorName:fichasTutorName(repPerson,d.person.fecha_nacimiento),
    assignment:d.assignment,teamName:team?.name||'Sin equipo',requirements:cleanReq,fedDocs:d.fedDocs,
    docsLabel:fichasDocsLabel(cleanReq),
    medicals:d.medicalSorted,medical:d.medicalSorted[0]||null,appointments:d.appointmentsSorted,appointment:d.appointment,
    appointmentNotifications:x.notifications,economic:d.economics[0]||null,economicConfig:x.config,payments:d.payments,
    clubberPlayer:d.clubberPlayer.find(v=>v.tipo==='deportista')||null,
    clubberTutor:x.clubberTutor.find(v=>v.tipo==='tutor')||null};
}
async function fetchFastFichasDetail(base){
  const id=base.id,insId=base.inscription.id,personId=base.personId;
  const [jr,ir,pr,dr,rr,ar,requirements,fr,mr,apr,er,par,vr]=await Promise.all([
    sb.from('jugadores').select('id,persona_id,activo,fecha_alta,fecha_baja,motivo_baja,perf01a_revision').eq('id',id),
    sb.from('inscripciones').select('id,jugador_id,temporada_id,categoria_id,fecha_solicitud,estado,observaciones,perf01a_revision,documento_identidad_usado_id,representacion_usada_id').eq('id',insId),
    sb.from('personas').select('id,nombre,primer_apellido,segundo_apellido,fecha_nacimiento,email_contacto,telefono').eq('id',personId),
    sb.from('documentos_identidad').select('persona_id,tipo,numero,es_principal,activo,created_at').eq('persona_id',personId).eq('activo',true).order('created_at',{ascending:false}),
    sb.from('representaciones_jugador').select('id,jugador_id,representante_persona_id,fecha_desde,fecha_hasta,motivo_alta,motivo_fin,excepcion_representacion_adulto').eq('jugador_id',id),
    sb.from('asignaciones_jugador_equipo').select('id,inscripcion_id,equipo_id,fecha_desde,fecha_hasta,motivo_cambio').eq('inscripcion_id',insId),
    loadCompleteRemoteFederationRequirements([insId]),
    sb.from('documentos_federativos').select('id,requisito_id,inscripcion_id,storage_path,nombre_original,mime_type,subtipo,estado,motivo_rechazo,aportado_at,revisado_at').eq('inscripcion_id',insId).order('aportado_at',{ascending:false}),
    sb.from('reconocimientos_medicos').select('id,jugador_id,fecha_reconocimiento,fecha_valido_hasta,fecha_validacion_rffm,resultado,centro_medico,observaciones,created_at').eq('jugador_id',id).order('fecha_reconocimiento',{ascending:false}),
    sb.from('citas_reconocimiento_medico').select('id,jugador_id,fecha_hora,lugar,direccion,indicaciones,estado,comunicada_at,created_at,updated_at').eq('jugador_id',id).order('fecha_hora',{ascending:false}),
    sb.from('situacion_economica_inscripcion').select('inscripcion_id,configuracion_id,equipo_id,importe_total,importe_pagado,estado_economico,fraccionamiento_clubber_validado,fecha_validacion_fraccionamiento,validado_fraccionamiento_por,origen_validacion_fraccionamiento,apto_para_ficha').eq('inscripcion_id',insId),
    sb.from('pagos_inscripcion').select('id,inscripcion_id,importe,metodo,fecha_pago,estado,referencia_externa,clubber_pago_id,observaciones,created_at').eq('inscripcion_id',insId).order('fecha_pago',{ascending:false}),
    sb.from('vinculos_clubber').select('id,tipo,persona_id,jugador_id,clubber_id,activo').eq('jugador_id',id).eq('activo',true)
  ]);
  const parsed=fichasParseDetailResponses(base,[jr,ir,pr,dr,rr,ar,requirements,fr,mr,apr,er,par,vr]);
  const derived=fichasPrepareDetailRelations(parsed),extras=await fichasReadDetailExtras(derived);
  return fichasBuildDetailModel(derived,extras);
}
function fichasDetailStillCurrent(key,serial,row,id){
  return key===fichasListContextKey()&&serial===fichasDetailSerial&&canUseFastFichas()&&
    activeClubViewId()==='clubView'&&(!row||row.isConnected)&&
    !!fichasListSnapshot?.rows.some(v=>v.id===id);
}
async function openFastFichasDetail(id){
  const key=fichasListContextKey(),base=fichasListSnapshot?.key===key?
    fichasListSnapshot.rows.find(v=>v.id===id):null;
  if(!base||!canUseFastFichas())return;
  const dialog=$('#adminPlayerModal');
  if(dialog?.open&&selectedRemotePlayerId!==id)return; // Protect uncommitted edits.
  const serial=++fichasDetailSerial;
  const row=[...$$('#adminTable .admin-row')].find(r=>r.dataset.id===id)||null;
  let marker=null;
  if(row){marker=document.createElement('span');marker.className='meta';marker.setAttribute('role','status');
    marker.textContent=' Abriendo ficha...';row.querySelector('td')?.append(marker);row.setAttribute('aria-busy','true');}
  try{
    const detail=await fetchFastFichasDetail(base);
    if(!fichasDetailStillCurrent(key,serial,row,id))return;
    fichasDetail={key,id,value:detail};fichasDetailStale=false;
    await openRemoteAdminPlayer(id);
  }catch(err){
    if(fichasDetailStillCurrent(key,serial,row,id)){
      console.error('Detalle Fichas ligero',err);showAppMessage('No se pudo abrir la ficha: '+String(err.message||err));
    }
  }finally{marker?.remove();row?.removeAttribute('aria-busy');}
}
function fillOperationalTeamFilter(select,available){
  if(!select)return;
  const previous=select.value||'all';
  select.innerHTML='<option value="all">Todos los equipos</option><option value="unassigned">Sin equipo</option>'+available.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
  select.value=[...select.options].some(o=>o.value===previous)?previous:'all';
}
function operationalTeamMatches(player,filter){
  if(filter==='all')return true;
  const id=player.assignment?.equipo_id||null;
  return filter==='unassigned'?!id:id===filter;
}
// FCH-4/I1: domain-only projection. This is intentionally a pure read model:
// display components may reuse the resulting task contract, but neither this
// function nor its compatibility adapter performs writes or grants access.
// A requirement has at most one current task, owned by precisely one actor.
function fichasOperationalTasks(v,{historical=false}={}){
  const state=v?.inscription?.estado,inscriptionId=v?.inscription?.id;
  if(historical||!state||state==='cancelada'||state==='ficha_tramitada'||!inscriptionId)return [];
  const tasks=[],seen=new Set();
  const add=(type,actor,status,title,tab,req=null,extra={})=>{
    const requirementId=req?.id||null;
    const key=[inscriptionId,type,requirementId||'inscription'].join(':');
    if(seen.has(key))return;
    seen.add(key);
    tasks.push({key,entityId:v.id,scopeKey:inscriptionId,stageKey:state,
      type,actor,status,title,reasonCode:type,
      destination:{tab,...(requirementId?{requirementId}: {})},
      // Availability must be resolved by the authorized UI adapter; do not
      // claim rights from the fact that a task is actionable in the domain.
      capability:actor==='club'?'players.manage':null,available:false,...extra});
  };
  const minor=!!v.birth&&ageOn(v.birth)!==null&&ageOn(v.birth)<18;
  const missingRep=minor&&!v.representation;
  if(missingRep)add('missing_representation','admin','blocked','Revisar representación legal','data');
  if(state==='pendiente_revision_inicial'){
    add('review_data','club','actionable','Revisar datos iniciales','summary');
  }else if(state==='devuelta_familia'){
    add('correct_data',missingRep?'admin':'familia',missingRep?'blocked':'waiting',
      'Subsanar correcciones solicitadas','data');
  }
  const mandatory=(v.requirements||[]).filter(req=>req.obligatorio);
  for(const req of mandatory){
    switch(req.estado){
      case 'validado': break;
      case 'aportado':
        add('review_docs','club','actionable','Revisar documento aportado','docs',req);break;
      case 'declarado_realizado':
        add('review_docs','club','actionable','Verificar trámite RFFM comunicado','docs',req);break;
      case 'rechazado':
      case 'nueva_version_solicitada':
        if(state!=='pendiente_revision_inicial'){
          add('correct_requirement',missingRep?'admin':'familia',missingRep?'blocked':'waiting',
            'Subsanar requisito federativo','docs',req);
        }
        break;
      case 'pendiente':
        // FCH-2 contract: an initial pending requirement is NOT an open
        // correction request. Review of the initial inscription is Club work.
        if(state!=='pendiente_revision_inicial'){
          add('provide_requirement',missingRep?'admin':'familia',missingRep?'blocked':'waiting',
            req.requiere_archivo?'Aportar documento obligatorio':'Comunicar trámite RFFM','docs',req);
        }
        break;
      default:
        add('unknown_requirement','club','blocked','Revisar estado documental desconocido','docs',req);
    }
  }
  const inValidatedStage=['datos_validados','documentacion_validada','lista_para_federar'].includes(state);
  if(inValidatedStage&&!v.assignment){
    add('assign_team','club','actionable','Asignar equipo','data');
  }
  if(inValidatedStage&&v.assignment){
    const config=v.economicConfig||null;
    if(!config||config.importe_inscripcion===null||config.importe_inscripcion===undefined){
      add('configure_economy','club','actionable','Configurar importe del equipo','economic',null,
        {groupKey:`team:${v.assignment.equipo_id}:economy`,capability:'economy.config.manage'});
    }else if(config.requiere_pago_ficha!==false&&!economicState(v).ok){
      // Do not infer Cluber validation work without a specific declaration.
      add('regularize_payment','familia','waiting','Regularizar situación económica','economic');
    }
  }
  if(state==='lista_para_federar'){
    if(remoteFederationReadiness(v).isReady){
      add('ready_to_process','club','actionable','Registrar ficha federativa tramitada','summary');
    }else{
      add('readiness_inconsistent','club','blocked',
        'Revisar incoherencia: lista para federar sin preparación completa','summary');
    }
  }else if(['datos_validados','documentacion_validada'].includes(state)&&remoteFederationReadiness(v).isReady){
    // These states normally advance automatically on the server. Detect a
    // potentially stale state; never offer an unauthorized manual transition.
    add('automatic_progression','club','blocked','Comprobar avance automático del expediente','summary');
  }
  return tasks;
}
// FCH-4/I6: group repeated actions into distinct inscriptions for a usable
// workbench. A team-wide incident is deliberately its own group.
function opsWorkGroups(items){
  const groups=new Map();
  for(const item of items||[]){
    const groupId=item.groupKey?'shared:'+item.groupKey:'inscription:'+item.scopeKey;
    if(!groups.has(groupId))groups.set(groupId,{key:groupId,items:[]});
    groups.get(groupId).items.push(item);
  }
  return [...groups.values()];
}
function fichasTaskInstruction(task){
  const requirement=task.requirementName?' ('+task.requirementName+')':'';
  switch(task.type){
    case 'review_data':return 'Comprueba los datos identificativos y la representaci\u00f3n. En Resumen > Tramitaci\u00f3n, pulsa el bot\u00f3n Validar datos personales o solicita correcciones a la familia.';
    case 'review_docs':return 'Comprueba el requisito'+requirement+' y valida, rechaza o solicita otra versi\u00f3n desde Documentaci\u00f3n.';
    case 'assign_team':return 'Selecciona un equipo activo de la misma categor\u00eda y guarda la asignaci\u00f3n en Datos y asignaci\u00f3n.';
    case 'ready_to_process':return 'El expediente est\u00e1 preparado: abre Resumen > Tramitaci\u00f3n y registra la ficha federativa como tramitada.';
    case 'configure_economy':return 'Configura el importe del equipo una sola vez. Esta incidencia puede afectar a varias fichas.';
    case 'automatic_progression':return 'Revisa en Resumen el avance autom\u00e1tico; no fuerces manualmente el estado.';
    case 'readiness_inconsistent':return 'Revisa los requisitos en Resumen para identificar por qu\u00e9 el expediente no est\u00e1 realmente preparado.';
    case 'missing_representation':return 'No avances el expediente hasta regularizar la representaci\u00f3n legal con Administraci\u00f3n.';
    case 'unknown_requirement':return 'Comprueba el estado del requisito'+requirement+' antes de continuar.';
    case 'correct_data':return 'La familia o el jugador debe responder a las correcciones solicitadas. El Club no puede sustituir esa aportaci\u00f3n.';
    case 'correct_requirement':return 'Esperando una nueva versi\u00f3n del requisito'+requirement+' por la familia o el jugador.';
    case 'provide_requirement':return 'Esperando que la familia o el jugador aporte el requisito'+requirement+'.';
    case 'regularize_payment':return 'Esperando regularizaci\u00f3n econ\u00f3mica; no registres un pago que el Club no haya verificado.';
    default:return task.status==='waiting'?'Esperando actuaci\u00f3n de la familia o jugador.':
      task.status==='blocked'?'Requiere revisar el bloqueo antes de continuar.':'Abre la secci\u00f3n indicada y comprueba la actuaci\u00f3n pendiente.';
  }
}
// FCH-4/I2: shared presentational primitives. The domain adapter below owns
// state, authorization scope and task derivation; these renderers accept only
// precomputed counts and labels. Economy/Equipment can supply other adapters.
const ControlBoardUI={
  metric({id,label,count,taskCount=null,description,selected=false,tone='neutral',unit='fichas afectadas'}){
    const meaning=taskCount===null?'':`<span class="ops-kpi__tasks">${taskCount} ${taskCount===1?'actuaci\u00f3n':'actuaciones'}</span>`;
    return `<button type="button" class="ops-kpi ops-tone-${esc(tone)}${selected?' is-selected':''}" data-ops-owner="${esc(id)}" aria-pressed="${selected}" aria-label="${esc(label)}: ${count} ${esc(unit)}${taskCount===null?'':', '+taskCount+' actuaciones'}"><span class="ops-kpi__number">${count}</span><strong>${esc(label)}</strong><small>${esc(description)}</small>${meaning}</button>`;
  },
  stage({id,label,count,selected=false,tone='neutral'}){
    return `<button type="button" class="ops-stage ops-tone-${esc(tone)}${selected?' is-selected':''}" data-ops-stage="${esc(id)}" aria-pressed="${selected}" aria-label="${esc(label)}: ${count} expedientes"><span class="ops-stage__number">${count}</span><span class="ops-stage__label">${esc(label)}</span></button>`;
  },
  // Generic worklist renderer. The domain adapter supplies labels, grouping,
  // owner, destination and availability; this component never computes rights.
  worklist(items,focusedKey,{canInspect=false,contextByScope=null}={}){
    const groups=opsWorkGroups(items);
    const current=groups.find(group=>group.items.some(item=>item.key===focusedKey))||groups[0]||null;
    const selected=current?.items.find(item=>item.key===focusedKey)||current?.items[0]||null;
    const list=groups.length?groups.map(group=>{
      const head=group.items[0],active=group===current;
      const counts={club:group.items.filter(t=>t.actor==='club'&&t.status==='actionable').length,
        familia:group.items.filter(t=>t.actor==='familia'&&t.status==='waiting').length,
        blocked:group.items.filter(t=>t.status==='blocked').length};
      const label=head.groupKey?'Incidencia com\u00fan de equipo':'Ficha con pendientes';
      return `<button type="button" class="ops-task${active?' is-selected':''}" data-ops-task="${esc(head.key)}" aria-pressed="${active}">
        <span class="ops-task__top"><strong>${esc(head.subject)}</strong><span class="ops-task__owner">${esc(label)}</span></span>
        <span class="ops-task__title">${esc(head.title)}${group.items.length>1?' y '+(group.items.length-1)+' m\u00e1s':''}</span>
        <span class="ops-task__meta">${esc(head.teamName)} \u00b7 ${esc(head.stageLabel)}</span>
        <span class="ops-task__counts">${group.items.length} ${group.items.length===1?'actuaci\u00f3n':'actuaciones'} en esta vista${counts.club?' \u00b7 '+counts.club+' Club':''}${counts.familia?' \u00b7 '+counts.familia+' familia':''}${counts.blocked?' \u00b7 '+counts.blocked+' bloqueos':''}</span>
        ${head.groupCount>1?`<span class="ops-task__meta">Afecta a ${head.groupCount} fichas del equipo</span>`:''}
      </button>`;
    }).join(''):'<p class="ops-empty">No hay fichas con actuaciones para los filtros seleccionados.</p>';
    const all=selected?(selected.groupKey?current.items:(contextByScope?.get(selected.scopeKey)||current.items)):[];
    const pending=[...all].sort((a,b)=>{
      const rank=t=>t.status==='actionable'?0:t.status==='blocked'?1:2;
      return rank(a)-rank(b)||a.key.localeCompare(b.key);
    });
    const clubPending=pending.filter(t=>t.actor==='club'&&t.status==='actionable').length;
    const waiting=pending.filter(t=>t.actor==='familia'&&t.status==='waiting').length;
    const blocked=pending.filter(t=>t.status==='blocked').length;
    const actions=pending.map(item=>{
      const actionable=item.status==='actionable'&&item.actor==='club';
      const canOpen=canInspect&&item.available!==false&&item.status!=='waiting';
      const owner=item.actor==='club'?'Club':item.actor==='familia'?'Familia / jugador':'Administraci\u00f3n';
      const status=item.status==='actionable'?'Por realizar':item.status==='waiting'?'Esperando aportaci\u00f3n':'Requiere revisi\u00f3n';
      const instruction=fichasTaskInstruction(item);
      const buttonText=item.type==='configure_economy'?'Abrir configuraci\u00f3n':
        item.status==='blocked'?'Revisar bloqueo':actionable?'Ir a resolver':'Consultar requisito';
      return `<article role="listitem" class="ops-fiche-action ops-fiche-action--${esc(item.status)}">
        <div class="ops-fiche-action__head"><strong>${esc(item.title)}${item.requirementName?' \u00b7 '+esc(item.requirementName):''}</strong><span>${esc(owner)} \u00b7 ${esc(status)}</span></div>
        <p>${esc(instruction)}</p><span class="ops-fiche-action__destination">Destino: ${esc(item.destinationLabel)}</span>
        ${item.status==='waiting'?'<span class="ops-fiche-action__waiting">Sin acci\u00f3n de validaci\u00f3n del Club hasta nueva aportaci\u00f3n.</span>':
          `<div class="ops-task-detail__actions"><button type="button" data-ops-open-task="${esc(item.key)}" ${canOpen?'':'disabled'}>${esc(buttonText)}</button></div>`}
      </article>`;
    }).join('');
    const selectedName=selected?.groupKey?'Incidencia compartida del equipo':'Pendientes de esta ficha';
    const detail=selected?`<div class="ops-task-detail__identity"><strong>${esc(selected.subject)}</strong><small>${esc(selected.teamName)} \u00b7 ${esc(selected.categoryName)}</small></div>
      <div class="ops-fiche-summary"><h4>${selectedName}</h4><p><strong>${pending.length}</strong> ${pending.length===1?'actuaci\u00f3n identificada':'actuaciones identificadas'} \u00b7 ${clubPending} del Club \u00b7 ${waiting} familia \u00b7 ${blocked} bloqueos</p></div>
      <div class="ops-fiche-actions" role="list" aria-label="Pendientes y siguientes pasos de la ficha">${actions}</div>
      <p class="ops-task-detail__hint">Las acciones se calculan a partir del estado actual. Despu\u00e9s de completar una operaci\u00f3n, la mesa se recarga y conserva los filtros.</p>`:
      '<p class="ops-empty">Selecciona una ficha con actuaciones para ver qu\u00e9 est\u00e1 pendiente y qui\u00e9n debe resolverlo.</p>';
    const pos=current?groups.indexOf(current):-1;
    return `<section class="ops-board__section" aria-labelledby="opsTasksTitle"><div class="ops-task-workbench__head"><div><h3 id="opsTasksTitle">5. Mesa de resoluci\u00f3n</h3><span>${groups.length} ${groups.length===1?'ficha o incidencia compartida':'fichas o incidencias compartidas'} \u00b7 ${items.length} ${items.length===1?'actuaci\u00f3n filtrada':'actuaciones filtradas'}. Una ficha puede tener varios pendientes.</span></div></div>
      <div class="ops-task-workbench"><div class="ops-task-list" role="group" aria-label="Fichas con actuaciones de la selecci\u00f3n">${list}</div>
      <aside class="ops-task-detail" aria-label="Pendientes de la ficha" aria-live="polite" aria-atomic="true"><div class="ops-task-detail__nav"><strong>Panel de actuaci\u00f3n</strong><span>
      <button type="button" data-ops-task-step="-1" aria-label="Ficha anterior" ${pos<=0?'disabled':''}>\u2190</button>
      <button type="button" data-ops-task-step="1" aria-label="Ficha siguiente" ${pos<0||pos===groups.length-1?'disabled':''}>\u2192</button></span></div>${detail}</aside></div></section>`;
  },
  // Generic category-grouped assignment queue. Business eligibility and permitted
  // targets come exclusively from the adapter; the UI has no independent rules.
  groupedAssignments(model,{canManage=false}={}){
    const items=model.groups.map(group=>{
      const players=group.players.map(item=>{
        const allowed=canManage&&item.ready&&group.teams.length>0;
        const options=group.teams.map(team=>`<option value="${esc(team.id)}">${esc(team.name)}${team.modality?' · '+esc(team.modality):''}</option>`).join('');
        return `<article class="ops-assignment-row" data-ops-assign-player="${esc(item.id)}">
          <div class="ops-assignment-row__identity"><strong>${esc(item.name)}</strong><span>${esc(item.stageLabel)}</span><small class="${item.ready?'ops-assignment-ok':'ops-assignment-wait'}">${esc(item.reason)}</small></div>
          <div class="ops-assignment-row__controls"><label>Equipo de destino<select data-ops-assign-select="${esc(item.id)}" aria-label="Equipo para ${esc(item.name)}" ${allowed?'':'disabled'}><option value="">Selecciona equipo</option>${options}</select></label>
            <button type="button" class="ops-assignment-commit" data-ops-assign-save="${esc(item.id)}" disabled>Asignar</button>
            <button type="button" class="ops-assignment-open" data-ops-assign-open="${esc(item.id)}" ${canManage?'':'disabled'}>Abrir ficha</button></div>
        </article>`;
      }).join('');
      return `<details class="ops-assignment-category" open><summary><strong>${esc(group.name)}</strong><span>${group.players.length} sin equipo · ${group.ready} asignables</span></summary>
        <div class="ops-assignment-category__teams">${group.teams.length?`Equipos disponibles: ${group.teams.map(t=>esc(t.name)).join(' · ')}`:'No hay equipos activos de esta categoría en la temporada.'}</div>
        <div class="ops-assignment-category__players">${players}</div></details>`;
    }).join('');
    const headline=model.historical?'Consulta histórica: no se pueden realizar asignaciones.':
      'Agrupados por la categoría oficial de la inscripción. Solo aparecen equipos activos compatibles de esta temporada.';
    return `<section class="ops-board__section ops-assignment-board" aria-labelledby="opsAssignmentTitle"><div class="ops-assignment-board__head"><div>
      <h3 id="opsAssignmentTitle">4. Asignar equipo a jugadores sin equipo</h3>
      <p>${headline}</p></div><div class="ops-assignment-count"><strong>${model.total}</strong><span>sin equipo</span><strong>${model.ready}</strong><span>asignables</span></div></div>
      <p class="ops-assignment-scope">Vista por categoría y búsqueda. Es independiente del filtro de equipo: los jugadores sin equipo nunca pertenecen todavía a uno.</p>
      ${items||'<p class="ops-empty">No hay jugadores sin equipo en las categorías y búsqueda seleccionadas.</p>'}
      <p class="ops-assignment-note">Las inscripciones en revisión o devueltas no se asignan hasta validar los datos. Cada asignación requiere confirmación y utiliza la RPC autorizada con control de concurrencia.</p>
    </section>`;
  },
  matrix(model,selection){
    const head=model.stages.map(s=>`<th scope="col">${esc(s.short)}</th>`).join('');
    const value=(team,stage)=>team.counts[stage.id]||0;
    const cell=(team,stage)=>`<button type="button" class="ops-matrix-cell${selection.team===team.id&&selection.stage===stage.id?' is-selected':''}" data-ops-team="${esc(team.id)}" data-ops-stage="${esc(stage.id)}" aria-pressed="${selection.team===team.id&&selection.stage===stage.id}" aria-label="${esc(team.name)}, ${esc(stage.label)}: ${value(team,stage)} expedientes">${value(team,stage)}</button>`;
    const rows=model.teams.map(t=>`<tr><th scope="row"><button type="button" class="ops-matrix-team${selection.team===t.id?' is-selected':''}" data-ops-team="${esc(t.id)}" aria-pressed="${selection.team===t.id}" title="Filtrar por equipo">${esc(t.name)}</button></th>${model.stages.map(s=>`<td>${cell(t,s)}</td>`).join('')}</tr>`).join('');
    const cards=model.teams.map(t=>`<article class="ops-team-card"><button type="button" class="ops-matrix-team${selection.team===t.id?' is-selected':''}" data-ops-team="${esc(t.id)}" aria-pressed="${selection.team===t.id}">${esc(t.name)} <span>${t.total} fichas</span></button><div class="ops-team-card__stages">${model.stages.map(s=>`<div><span>${esc(s.short)}</span>${cell(t,s)}</div>`).join('')}</div></article>`).join('');
    return `<div class="ops-matrix-desktop" tabindex="0"><table class="ops-matrix-table"><thead><tr><th scope="col">Equipo</th>${head}</tr></thead><tbody>${rows||`<tr><td colspan="${model.stages.length+1}">No hay equipos con fichas en el ámbito seleccionado.</td></tr>`}</tbody></table></div><div class="ops-matrix-mobile">${cards||'<p class="ops-empty">No hay equipos con fichas en el ámbito seleccionado.</p>'}</div>`;
  }
};
// One current administrative state per inscription; returned corrections are a
// side branch, not a fictional step in a linear progression.
const FCH4_CONTROL_STAGES=[
  {id:'pendiente_revision_inicial',label:'Revisión inicial',short:'Inicial',tone:'neutral'},
  {id:'datos_validados',label:'Datos validados',short:'Datos',tone:'neutral'},
  {id:'documentacion_validada',label:'Documentación validada',short:'Docs.',tone:'neutral'},
  {id:'lista_para_federar',label:'Lista para federar',short:'Listas',tone:'warning'},
  {id:'ficha_tramitada',label:'Ficha tramitada',short:'Tramitadas',tone:'success'},
  {id:'devuelta_familia',label:'Correcciones solicitadas',short:'Devueltas',tone:'warning'}
];
function fichasControlBoardModel(players,teams,{historical=false,category='all',team='all',query=''}={}){
  const q=String(query||'').trim().toLocaleLowerCase('es');
  const eligible=(players||[]).filter(v=>v?.inscription&&v.inscription.estado!=='cancelada'&&
    fichasSeasonIncludes(v)&&(category==='all'||v.inscription.categoria_id===category)&&
    (!q||String(v.name||'').toLocaleLowerCase('es').includes(q)));
  const rows=team==='all'?eligible:eligible.filter(v=>operationalTeamMatches(v,team));
  const stageCount=list=>{
    const out=Object.fromEntries(FCH4_CONTROL_STAGES.map(s=>[s.id,0]));
    for(const v of list)if(Object.hasOwn(out,v.inscription.estado))out[v.inscription.estado]++;
    return out;
  };
  const byTeam=new Map();
  for(const v of eligible){
    const id=v.assignment?.equipo_id||'unassigned';
    if(!byTeam.has(id))byTeam.set(id,[]);
    byTeam.get(id).push(v);
  }
  const names=new Map((teams||[]).map(t=>[t.id,t.name]));
  const sortedTeams=[...byTeam].map(([id,list])=>({id,name:id==='unassigned'?'Sin equipo':names.get(id)||list[0].teamName||'Equipo',total:list.length,counts:stageCount(list)}))
    .sort((a,b)=>(a.id==='unassigned'?-1:b.id==='unassigned'?1:a.name.localeCompare(b.name,'es')));
  // Group one economic configuration issue by team; other requirements stay
  // per-inscription/per-requirement. Do not mix task counts with player counts.
  const tasks=new Map(),affected={club:new Set(),familia:new Set(),blocked:new Set()};
  if(!historical)for(const v of rows)for(const t of fichasOperationalTasks(v)){
    if(t.actor==='club'&&t.status==='actionable')affected.club.add(t.scopeKey);
    if(t.actor==='familia'&&t.status==='waiting')affected.familia.add(t.scopeKey);
    if(t.status==='blocked')affected.blocked.add(t.scopeKey);
    const key=t.groupKey||t.key;
    if(!tasks.has(key))tasks.set(key,t);
  }
  const work=[...tasks.values()];
  return {historical,total:rows.length,teams:sortedTeams,stages:FCH4_CONTROL_STAGES,
    counts:stageCount(rows),selectedTeam:team,
    actors:{club:affected.club.size,familia:affected.familia.size,blocked:affected.blocked.size},
    actorTasks:{club:work.filter(t=>t.actor==='club'&&t.status==='actionable').length,
      familia:work.filter(t=>t.actor==='familia'&&t.status==='waiting').length,
      blocked:work.filter(t=>t.status==='blocked').length},
    totalTasks:work.length};
}
// Assignment targets must use the SAME management season as the Fichas
// snapshot, including Club profiles without permission to switch seasons.
function fichasAssignmentSeasonTeams(){
  const season=fichasManagementSeason();
  return season?dbTeams.filter(t=>t.seasonId===season.id):[];
}
// FCH-4/I5: category-first, unassigned enrollment work queue. Read-only
// projection of the already authorized Fichas snapshot, never a new RPC/read.
// A category comes from the current season inscription, NOT inferred birth age.
function fichasCategoryAssignmentModel(players,seasonTeams,{historical=false,category='all',query=''}={}){
  const q=String(query||'').trim().toLocaleLowerCase('es');
  const eligible=(players||[]).filter(v=>v?.inscription&&v.inscription.estado!=='cancelada'&&
    fichasSeasonIncludes(v)&&!v.assignment&&
    (category==='all'||v.inscription.categoria_id===category)&&
    (!q||String(v.name||'').toLocaleLowerCase('es').includes(q)));
  const groups=new Map();
  for(const player of eligible){
    const catId=player.inscription.categoria_id||'uncategorized';
    if(!groups.has(catId)){
      const teams=(seasonTeams||[]).filter(t=>t.active===true&&!!player.inscription.categoria_id&&
        t.categoryId===player.inscription.categoria_id)
        .sort((a,b)=>String(a.name).localeCompare(String(b.name),'es',{numeric:true}));
      groups.set(catId,{id:catId,name:catId==='uncategorized'?'Categoría pendiente':
        (player.categoryName||dbCategoryName(catId)),teams,players:[],ready:0});
    }
    const group=groups.get(catId),state=player.inscription.estado;
    const statusOk=['datos_validados','documentacion_validada','lista_para_federar'].includes(state);
    const ready=!historical&&player.active!==false&&statusOk&&group.teams.length>0;
    const reason=historical?'Consulta histórica: solo lectura':player.active===false?'Jugador inactivo':
      state==='pendiente_revision_inicial'?'Primero validar datos personales':
      state==='devuelta_familia'?'Esperando correcciones de la familia':
      state==='ficha_tramitada'?'Incoherencia: ficha tramitada sin equipo':
      !player.inscription.categoria_id?'La inscripción no tiene categoría válida':
      !statusOk?'Revisar el estado de inscripción':
      !group.teams.length?'Sin equipos activos compatibles':
      'Datos validados: puede asignarse a un equipo';
    group.players.push({id:player.id,inscriptionId:player.inscription.id,
      name:player.name||'Jugador',stage:state,stageLabel:remotePlayerStateLabel(player),
      ready,reason});
    if(ready)group.ready++;
  }
  const sorted=[...groups.values()].sort((a,b)=>
    categoryAgeOrder(a.id)-categoryAgeOrder(b.id)||a.name.localeCompare(b.name,'es'));
  for(const group of sorted)group.players.sort((a,b)=>a.name.localeCompare(b.name,'es'));
  return {historical,total:eligible.length,ready:sorted.reduce((sum,g)=>sum+g.ready,0),groups:sorted};
}
// FCH-4/I5 END
// FCH-4/I3: project task rows once for the queue and contextual panel. It is
// deliberately read-only; age/SLA is not derived without an audited date.
// FCH-4/I4: interaction only. Both views share filters, reads and permissions.
let fch4ViewMode='control';
let fch4FocusedTaskKey=null;
let fch4VisibleTasks=[];
let fch4ContextTasksByScope=new Map();
function fichasControlTaskRows(players,{historical=false,category='all',team='all',stage='all',owner='all',query=''}={}){
  if(historical)return [];
  const term=String(query||'').trim().toLocaleLowerCase('es'),byKey=new Map();
  const ownerMatch=t=>owner==='all'||
    (owner==='club'&&t.actor==='club'&&t.status==='actionable')||
    (owner==='waiting_any_family'&&t.actor==='familia'&&t.status==='waiting')||
    (owner==='familia'&&t.actor==='familia'&&['correct_data','correct_requirement'].includes(t.type))||
    (owner==='blocked'&&t.status==='blocked')||
    (owner==='docs_incomplete'&&['review_docs','correct_requirement','provide_requirement'].includes(t.type))||
    (owner==='review_data'&&t.type==='review_data')||
    (owner==='review_docs'&&t.type==='review_docs')||
    (owner==='assign_team'&&t.type==='assign_team')||
    (owner==='ready_to_process'&&t.type==='ready_to_process');
  for(const player of players||[]){
    if(!player?.inscription||player.inscription.estado==='cancelada'||!fichasSeasonIncludes(player)||
       (category!=='all'&&player.inscription.categoria_id!==category)||
       !operationalTeamMatches(player,team)||
       (term&&!String(player.name||'').toLocaleLowerCase('es').includes(term))||
       !fichasPhaseMatches(player,stage))continue;
    for(const task of fichasOperationalTasks(player)){
      if(!ownerMatch(task))continue;
      const key=task.groupKey||task.key,existing=byKey.get(key);
      if(existing){existing.groupCount++;continue;}
      const requirement=task.destination?.requirementId?
        (player.requirements||[]).find(req=>req.id===task.destination.requirementId):null;
      const tabs={summary:'Resumen y tramitación',data:'Datos y asignación',docs:'Documentación federativa',economic:'Economía',history:'Histórico'};
      const group=!!task.groupKey;
      byKey.set(key,{...task,key,groupCount:1,
        subject:group?'Equipo: '+(player.teamName||'Sin equipo'):(player.name||'Jugador'),
        teamName:player.teamName||'Sin equipo',teamId:player.assignment?.equipo_id||null,
        categoryName:player.categoryName||'Sin categoría',
        stageLabel:remotePlayerStateLabel(player),
        destinationLabel:tabs[task.destination?.tab]||'Resumen',
        requirementName:requirement?.nombre||'',
        reason:task.status==='waiting'?'Pendiente de la familia o del jugador.':
          task.status==='blocked'?'Es necesario revisar la condición bloqueante.':'Actuación pendiente del personal autorizado.'});
    }
  }
  const order={ready_to_process:0,review_docs:1,review_data:2,assign_team:3,configure_economy:4,
    missing_representation:5,readiness_inconsistent:6,automatic_progression:7};
  return [...byKey.values()].sort((a,b)=>(order[a.type]??20)-(order[b.type]??20)||
    a.teamName.localeCompare(b.teamName,'es')||a.subject.localeCompare(b.subject,'es')||a.key.localeCompare(b.key));
}
function fch4FocusRequirementInModal(task){
  const modal=$('#adminPlayerModal');if(!modal?.open)return;
  if(['review_data','ready_to_process','automatic_progression','readiness_inconsistent'].includes(task?.type)){
    const target=modal.querySelector('#playerWorkflowSection');
    if(target){modal.querySelectorAll('.ops-target-requirement').forEach(el=>el.classList.remove('ops-target-requirement'));target.classList.add('ops-target-requirement');target.scrollIntoView({block:'center',behavior:'auto'});
      modal.querySelector('#advanceStatus')?.focus({preventScroll:true});}
    return;
  }
  if(!task?.destination?.requirementId||task.destination.tab!=='docs')return;
  const target=[...modal.querySelectorAll('[data-document-requirement]')].find(el=>
    el.dataset.documentRequirement===task.destination.requirementId);
  if(!target){showAppMessage('La ficha se ha abierto, pero este requisito ya no está disponible. Actualiza el Centro de Control.');return;}
  modal.querySelectorAll('.ops-target-requirement').forEach(el=>el.classList.remove('ops-target-requirement'));
  target.classList.add('ops-target-requirement');target.focus({preventScroll:true});
  target.scrollIntoView({block:'center',behavior:'auto'});
}
function renderFch4Workbench({focus='task'}={}){
  const wrapper=$('#fch4ControlBoard .ops-task-workbench-wrapper');if(!wrapper)return;
  const previousScroll=wrapper.querySelector('.ops-task-list')?.scrollTop||0;
  wrapper.innerHTML=ControlBoardUI.worklist(fch4VisibleTasks,fch4FocusedTaskKey,{
    canInspect:currentUser?.source==='supabase'&&can('players.manage')&&!fichasHistoricalSeason(),contextByScope:fch4ContextTasksByScope});
  const list=wrapper.querySelector('.ops-task-list');if(list)list.scrollTop=previousScroll;
  const match=focus==='nav'?wrapper.querySelector('[data-ops-task-step="1"]'): [...wrapper.querySelectorAll('[data-ops-task]')].find(
    el=>el.dataset.opsTask===fch4FocusedTaskKey);
  match?.focus({preventScroll:true});
}
// FCH-4/I5: one player at a time; the existing RPC 115/112 enforces JWT,
// authorized role, revision CAS, idempotency, same-season/category and auditing.
const fch4AssignmentBusy=new Set();
function fch4AssignmentCurrentPlayer(id){
  const rows=canUseFastFichas()?fichasListSnapshot?.rows||[]:remoteClubPlayers;
  return rows.find(p=>p.id===id)||null;
}
function fch4AssignmentCandidate(playerId,teamId){
  const player=fch4AssignmentCurrentPlayer(playerId);
  if(!player)return null;
  const model=fichasCategoryAssignmentModel([player],fichasAssignmentSeasonTeams());
  const group=model.groups[0],entry=group?.players.find(p=>p.id===playerId);
  const target=group?.teams.find(t=>t.id===teamId);
  return entry?.ready&&target&&player.inscription?.id===entry.inscriptionId?
    {player,entry,target}:null;
}
async function openFch4AssignmentDetail(playerId){
  if(activeClubViewId()!=='clubView'||currentUser?.source!=='supabase'||
    !can('players.manage')||fichasHistoricalSeason()||$('#adminPlayerModal')?.open)return;
  const player=fch4AssignmentCurrentPlayer(playerId);
  if(!player||player.assignment||player.inscription?.estado==='cancelada')return;
  activeAdminPlayerTab=['pendiente_revision_inicial','devuelta_familia'].includes(player.inscription.estado)?'summary':'data';
  if(canUseFastFichas())await openFastFichasDetail(playerId);
  else await openRemoteAdminPlayer(playerId);
}
async function saveFch4CategoryAssignment(playerId,teamId){
  if(activeClubViewId()!=='clubView'||currentUser?.source!=='supabase'||
    !can('players.manage')||!activeProfileForRole()?.grantId||fichasHistoricalSeason()||
    $('#adminPlayerModal')?.open||fch4AssignmentBusy.has(playerId))return;
  const initial=fch4AssignmentCandidate(playerId,teamId);
  if(!initial){await showAppMessage('La inscripción debe estar validada y el equipo debe ser activo y compatible con su categoría. Actualiza el Centro de Control.',{tone:'warning'});return;}
  const context=canUseFastFichas()?fichasListContextKey():clubLoadContextKey();
  const grant=activeProfileForRole().grantId;
  fch4AssignmentBusy.add(playerId);
  try{
    const confirmed=await showAppConfirm({title:'Confirmar asignación de equipo',confirmLabel:'Asignar equipo',
      message:`${initial.player.name} · ${initial.player.categoryName||'Categoría'}\nEquipo: ${initial.target.name}\n\nEsta asignación afectará a la inscripción de la temporada y quedará auditada.`});
    if(!confirmed)return;
    const currentContext=canUseFastFichas()?fichasListContextKey():clubLoadContextKey();
    const again=fch4AssignmentCandidate(playerId,teamId);
    if(activeClubViewId()!=='clubView'||fichasHistoricalSeason()||grant!==activeProfileForRole()?.grantId||
      currentContext!==context||!again||again.entry.inscriptionId!==initial.entry.inscriptionId){
      await showAppMessage('La ficha, el perfil o la temporada ha cambiado. Revisa la asignación antes de repetirla.',{tone:'warning'});return;
    }
    let saved=false;
    try{
      await perf01aChangeTeamForInscription(again.entry.inscriptionId,teamId,'Asignación inicial desde Centro de Control');
      saved=true;
      await renderRemoteClub({refresh:true,requireFresh:true});
      await showAppMessage(`Equipo asignado: ${again.target.name}. La mesa de pendientes se ha actualizado.`,{title:'Asignación registrada'});
    }catch(err){
      const uncertain=!saved&&String(err.message||err).includes('Asignación procesada, pero el contexto ha cambiado');
      const message=saved?'La asignación se ha guardado, pero la actualización de la mesa no se ha completado. Recarga Fichas antes de continuar.':
        uncertain?'El backend ha procesado la asignación mientras cambiaba el contexto. Recarga Fichas para comprobarla; no la repitas todavía.':
        'No se pudo registrar la asignación: '+String(err.message||err);
      await showAppMessage(message,{title:saved||uncertain?'Comprobar asignación':'Asignación no registrada',tone:'warning'});
    }
  }finally{fch4AssignmentBusy.delete(playerId);}
}
async function openFch4OperationalTask(key){
  if(activeClubViewId()!=='clubView'||currentUser?.source!=='supabase'||!can('players.manage')||fichasHistoricalSeason())return;
  const task=fch4VisibleTasks.find(item=>item.key===key)||[...fch4ContextTasksByScope.values()].flat().find(item=>item.key===key);if(!task||task.status==='waiting'||task.available===false)return;
  if($('#adminPlayerModal')?.open){showAppMessage('Cierra primero la ficha abierta para cambiar de expediente.');return;}
  if(task.type==='configure_economy'){
    if(!can('economy.config.manage')||!task.teamId)return;
    try{await loadEconomicConfigs();if(activeClubViewId()==='clubView'&&!fichasHistoricalSeason())openEconomicConfig(task.teamId)}
    catch(err){showAppMessage('No se pudo abrir la configuración económica: '+String(err.message||err))}
    return;
  }
  const playerId=task.entityId;
  activeAdminPlayerTab=task.destination?.tab||'summary';
  if(canUseFastFichas())await openFastFichasDetail(playerId);
  else await openRemoteAdminPlayer(playerId);
  if(selectedRemotePlayerId===playerId&&$('#adminPlayerModal')?.open)fch4FocusRequirementInModal(task);
}
function renderFichasControlBoard(players,season){
  const node=$('#fch4ControlBoard');if(!node)return;
  const selection={team:$('#clubTeamFilter')?.value||'all',stage:$('#statusFilter')?.value||'all',
    owner:$('#clubPendingActorFilter')?.value||'all'};
  const model=fichasControlBoardModel(players,dbSeasonTeams(),{
    historical:fichasHistoricalSeason(season),category:$('#clubCategoryFilter')?.value||'all',
    team:selection.team,query:$('#searchInput')?.value||''});
  const work=fichasControlTaskRows(players,{historical:model.historical,
    category:$('#clubCategoryFilter')?.value||'all',team:selection.team,stage:selection.stage,
    owner:selection.owner,query:$('#searchInput')?.value||''});
  work.forEach(task=>{task.available=!!(currentUser?.source==='supabase'&&can('players.manage')&&
    (task.type!=='configure_economy'||can('economy.config.manage')));});
  // The right-hand panel shows ALL outstanding actions of a selected
  // inscription, even when the visible queue has an owner/stage filter.
  const visibleScopes=new Set(work.filter(t=>!t.groupKey).map(t=>t.scopeKey));
  fch4ContextTasksByScope=new Map();
  for(const player of players||[]){
    const id=player.inscription?.id;
    if(!visibleScopes.has(id)||fch4ContextTasksByScope.has(id))continue;
    const all=fichasControlTaskRows([player]);
    all.forEach(task=>{task.available=!!(currentUser?.source==='supabase'&&can('players.manage')&&
      (task.type!=='configure_economy'||can('economy.config.manage')));});
    fch4ContextTasksByScope.set(id,all);
  }
  fch4VisibleTasks=work;
  if(!work.some(t=>t.key===fch4FocusedTaskKey))fch4FocusedTaskKey=work[0]?.key||null;
  const main=model.stages.filter(s=>s.id!=='devuelta_familia');
  const returned=model.stages.find(s=>s.id==='devuelta_familia');
  const category=$('#clubCategoryFilter')?.selectedOptions?.[0]?.textContent||'Todas las categorías';
  const teamLabel=selection.team==='all'?'Todos los equipos':selection.team==='unassigned'?'Sin equipo':
    $('#clubTeamFilter')?.selectedOptions?.[0]?.textContent||'Equipo';
  const searchLabel=$('#searchInput')?.value?.trim()||'';
  node.innerHTML=`<div class="ops-board__heading"><div><span class="eyebrow dark">FCH-4 · Mesa operativa</span><h2>Centro de Control</h2><p>El flujo cuenta inscripciones; las colas cuentan actuaciones concretas.</p></div><button type="button" class="ops-board__clear" data-ops-clear>Ver todo el Club</button></div>
    <div class="ops-board__scope" role="status">${esc(season?.name||'Temporada')} · ${esc(category)} · ${esc(teamLabel)}${searchLabel?' · Búsqueda: '+esc(searchLabel):''} · <strong>${model.total} inscripciones</strong>${model.historical?' · Consulta histórica, sin actuaciones':''}</div>
    <section class="ops-board__section" aria-labelledby="opsFlowTitle"><h3 id="opsFlowTitle">1. Flujo de fichas</h3><div class="ops-flow">${main.map(s=>ControlBoardUI.stage({...s,count:model.counts[s.id],selected:selection.stage===s.id})).join('')}</div><div class="ops-return">↩ <span>Ramal de subsanaciones</span> ${ControlBoardUI.stage({...returned,count:model.counts[returned.id],selected:selection.stage===returned.id})}</div></section>
    <section class="ops-board__section" aria-labelledby="opsOwnersTitle"><h3 id="opsOwnersTitle">2. Fichas afectadas por responsable</h3><p class="ops-board__count-note">La cifra principal indica fichas distintas; debajo se muestran las actuaciones. Una ficha puede necesitar intervenci\u00f3n del Club y de la familia a la vez.</p><div class="ops-kpi-grid">${[
      {id:'club',label:'Acción del Club',count:model.actors.club,taskCount:model.actorTasks.club,description:'Fichas con actuaciones del Club',tone:'neutral'},
      {id:'waiting_any_family',label:'Esperando a familias',count:model.actors.familia,taskCount:model.actorTasks.familia,description:'Fichas que esperan aportaciones',tone:'warning'},
      {id:'blocked',label:'Bloqueos',count:model.actors.blocked,taskCount:model.actorTasks.blocked,description:'Fichas con condiciones bloqueantes',tone:'danger'}
    ].map(metric=>ControlBoardUI.metric({...metric,selected:selection.owner===metric.id})).join('')}</div></section>
    <section class="ops-board__section" aria-labelledby="opsMatrixTitle"><div class="ops-board__matrix-head"><h3 id="opsMatrixTitle">3. Situación por equipos</h3><span>${model.teams.length} equipos con fichas · selecciona una celda</span></div>${ControlBoardUI.matrix(model,selection)}</section>
    ${ControlBoardUI.groupedAssignments(fichasCategoryAssignmentModel(players,fichasAssignmentSeasonTeams(),{
      historical:model.historical,category:$('#clubCategoryFilter')?.value||'all',
      query:$('#searchInput')?.value||''}),{canManage:currentUser?.source==='supabase'&&can('players.manage')&&!model.historical})}
    <div class="ops-task-workbench-wrapper">${ControlBoardUI.worklist(work,fch4FocusedTaskKey,{canInspect:currentUser?.source==='supabase'&&can('players.manage')&&!model.historical,contextByScope:fch4ContextTasksByScope})}</div>
    <p class="ops-board__foot">${model.historical?'Temporada histórica: únicamente consulta de estados y equipos.':'Elige una actuación y usa el panel para abrir el expediente exacto. Al guardar, la mesa recalcula los pendientes; puedes continuar con la siguiente tarea.'} La búsqueda y categoría afectan a todo el centro; RRMM y pago solo al listado avanzado.</p>`;
}
function applyFichasBoardFilter(action,values={}){
  if(activeClubViewId()!=='clubView'||!can('players.read_all'))return;
  const stage=$('#statusFilter'),team=$('#clubTeamFilter'),owner=$('#clubPendingActorFilter');
  if(!stage||!team||!owner)return;
  const change=(select,value)=>{if([...select.options].some(o=>o.value===value))select.value=select.value===value?'all':value;};
  if(action==='clear'){
    stage.value='all';team.value='all';owner.value='all';
    const category=$('#clubCategoryFilter');if(category)category.value='all';
  }else if(action==='cell'){
    const newTeam=values.team,newStage=values.stage;
    if([...team.options].some(o=>o.value===newTeam)&&[...stage.options].some(o=>o.value===newStage)){
      const same=team.value===newTeam&&stage.value===newStage;
      team.value=same?'all':newTeam;stage.value=same?'all':newStage;
    }
  }else if(action==='team')change(team,values.team);
  else if(action==='stage')change(stage,values.stage);
  else if(action==='owner')change(owner,values.owner);
  else return;
  // Board selection clears unrelated legacy constraints so the clicked count
  // does not appear to lead to an empty list due to an old quick filter.
  clubQuickFilter='all';
  const payment=$('#clubPaymentFilter'),medical=$('#clubMedicalFilter'),search=$('#searchInput');
  if(payment)payment.value='all';if(medical)medical.value='all';if(search&&action==='clear')search.value='';
  resetListPage('club');renderClub();
}
// FCH-4/I4: desktop-first view switch. Never refetch or mutate merely to
// reveal the advanced list; its data continue to be rendered in the same pass.
function setFch4ViewMode(mode,{moveFocus=false}={}){
  if(mode!=='control'&&mode!=='list')return;
  fch4ViewMode=mode;
  const root=$('#clubView');if(root)root.dataset.fch4Mode=mode;
  const board=$('#fch4ControlBoard'),legacy=$('#fch4AdvancedArea');
  if(board)board.hidden=mode!=='control';
  if(legacy)legacy.hidden=mode!=='list';
  $$('#clubView [data-fch4-mode]').forEach(button=>{
    const active=button.dataset.fch4Mode===mode;
    button.classList.toggle('is-selected',active);
    button.setAttribute('aria-pressed',String(active));
  });
  const hint=$('#fch4ModeHint');
  if(hint)hint.textContent=mode==='control'?
    'Vista de trabajo: flujo, equipos y resolución de actuaciones.':
    'Consulta detallada: indicadores adicionales, fichas y paginación.';
  // Quick filters are available only in the legacy list. When returning to
  // the board, clear their hidden criteria; shared scope filters remain intact.
  if(mode==='control'){
    clubQuickFilter='all';
    const payment=$('#clubPaymentFilter'),medical=$('#clubMedicalFilter');
    if(payment)payment.value='all';if(medical)medical.value='all';
    updateQuickFilterUI();
  }
  if(moveFocus){
    const target=mode==='control'?$('#fch4ControlBoard'):$('#fch4ListHeading');
    target?.scrollIntoView({block:'start',behavior:'auto'});
    if(target?.hasAttribute('tabindex'))target.focus({preventScroll:true});
  }
}
// END FCH-4/I2 shared control board.

function fichasWorkItems(v){
  const work=new Set(),state=v?.inscription?.estado;
  if(!state||state==='cancelada'||fichasHistoricalSeason())return work;
  const tasks=fichasOperationalTasks(v);
  if(state!=='ficha_tramitada'&&(v.requirements||[]).some(r=>r.obligatorio&&r.estado!=='validado'))work.add('docs_incomplete');
  for(const task of tasks){
    if(task.actor==='club'&&task.status==='actionable')work.add('club');
    if(task.actor==='familia'&&task.status==='waiting'&&['correct_data','correct_requirement'].includes(task.type)){
      work.add('familia');work.add('waiting_family');
    }
    if(task.type==='review_data')work.add('review_data');
    if(task.type==='review_docs')work.add('review_docs');
    if(task.type==='assign_team')work.add('assign_team');
    if(task.type==='ready_to_process')work.add('ready_to_process');
    if(task.status==='blocked')work.add('blocked');
  }
  // No-action is exclusive with every real task, including waiting/blocked
  // tasks. A ready-to-federate inscription must never be marked no-action.
  if(!tasks.length)work.add('no_assigned_action');
  return work;
}
// FCH-3C: navigation hint only; never authorizes or mutates a record.
function fichasTargetTab(queue){
  if(queue==='review_data'||queue==='assign_team')return 'data';
  if(queue==='review_docs'||queue==='docs_incomplete')return 'docs';
  if(queue==='waiting_family'||queue==='familia')return 'history';
  return 'summary';
}
function fichasOpenContextTab(){
  if(activeClubViewId()!=='clubView')return 'summary';
  return fichasTargetTab($('#clubPendingActorFilter')?.value||'all');
}
function fichasPendingActors(v){return fichasWorkItems(v)}
function fichasNeedsReview(v){
  const work=fichasWorkItems(v);
  return work.has('review_data')||work.has('review_docs');
}
function fichasPhaseMatches(v,filter){
  return filter==='all'||filter===v.inscription?.estado||
    (filter==='pending'&&!remoteFederationReadiness(v).isReady)||
    (filter==='complete'&&remoteFederationReadiness(v).isReady);
}
function operationPendingLabels(v){
  const labels=[];
  if(v.inscription?.estado==='cancelada')return labels;
  if(!remoteDataValidated(v))labels.push('Datos');
  if(!v.assignment)labels.push('Equipo');
  if(!federationDocsComplete(v))labels.push('Documentación');
  if(!v.representation&&v.birth&&ageOn(v.birth)<18)labels.push('Representación');
  return labels;
}
function operationMedicalAlert(v){const m=remoteMedicalEvaluation(v);return !m.apto||m.key==='soon';}
async function renderRemoteClub(options={}){
  if(currentRole==='coach'||!can('players.read_all'))return;
  const silent=Boolean(options?.silent),refresh=options?.refresh!==false,useFast=canUseFastFichas();
  const perfRenderTrace=perf01aStart(useFast?'fast-render':'legacy-render');
  const renderContext=useFast?fichasListContextKey():clubLoadContextKey(),renderSerial=++clubRenderSerial;
  if(refresh&&!silent)$('#adminTable').innerHTML='<tr><td colspan="7">Cargando fichas desde Supabase…</td></tr>';
  try{
    if(refresh){const t0=performance.now();if(useFast){await loadFastFichasList();fichasDetailStale=true}else await loadRemoteClubData();console.info('[PERF01A] fichas-load ms',Math.round(performance.now()-t0),'mode='+(useFast?'fast':'legacy'));if(renderContext!==(useFast?fichasListContextKey():clubLoadContextKey())||renderSerial!==clubRenderSerial)return;markListMetric('club','remoteRefreshes');perf01aCheckpoint(perfRenderTrace,'await_cargador')}
    if(renderContext!==(useFast?fichasListContextKey():clubLoadContextKey())||renderSerial!==clubRenderSerial)return;
    if(useFast&&activeClubViewId()!=='clubView')return;
    const listPlayers=useFast?fichasListSnapshot?.rows||[]:remoteClubPlayers;
    const season=fichasManagementSeason(),history=fichasHistoricalSeason(season);
    const historicalLabel=$('#fichasHistoricalHint');
    if(historicalLabel){historicalLabel.hidden=!history;if(history)historicalLabel.textContent=
      `Consulta de ${season?.name||'temporada anterior'}: inscripciones y último equipo del periodo. Documentación, pago y RRMM muestran el estado registrado actualmente.`;}
    markListMetric('club','localRenders');
    const catSel=$('#clubCategoryFilter');if(catSel){const prev=catSel.value||'all';catSel.innerHTML='<option value="all">Todas las categorías</option>'+dbCategories.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');if([...catSel.options].some(o=>o.value===prev))catSel.value=prev}
    fillOperationalTeamFilter($('#clubTeamFilter'),dbSeasonTeams());
    renderFichasControlBoard(listPlayers,season);
    const tf=$('#clubTeamFilter')?.value||'all',pf=can('economy.read_all')?$('#clubPaymentFilter')?.value||'all':'all',mf=$('#clubMedicalFilter')?.value||'all';
    if($('#clubPaymentFilter'))$('#clubPaymentFilter').hidden=!can('economy.read_all');
    const q=$('#searchInput').value.trim().toLowerCase(),f=$('#statusFilter').value,cf=$('#clubCategoryFilter')?.value||'all',actorFilter=$('#clubPendingActorFilter')?.value||'all';
    const rows=listPlayers.filter(v=>{const readiness=remoteFederationReadiness(v);const d18=v.birth?dayDiff(isoToday(),addYears(v.birth,18)):null;const quick=clubQuickFilter==='all'||(clubQuickFilter==='complete'&&readiness.isReady)||(clubQuickFilter==='docs'&&!federationDocsComplete(v))||(clubQuickFilter==='review'&&fichasNeedsReview(v))||(clubQuickFilter==='medical90'&&remoteMedicalEvaluation(v).key==='soon')||(clubQuickFilter==='adult30'&&d18!==null&&d18>=0&&d18<=30)||(clubQuickFilter==='payment'&&!economicState(v).ok);return quick&&fichasPhaseMatches(v,f)&&(actorFilter==='all'||(actorFilter==='waiting_any_family'?fichasOperationalTasks(v).some(t=>t.actor==='familia'&&t.status==='waiting'):fichasPendingActors(v).has(actorFilter)))&&(cf==='all'||v.inscription?.categoria_id===cf)&&fichasSeasonIncludes(v)&&operationalTeamMatches(v,tf)&&(pf==='all'||(pf==='pending'?!economicState(v).ok:economicState(v).ok))&&(mf==='all'||operationMedicalAlert(v))&&v.name.toLowerCase().includes(q)});
    perf01aCheckpoint(perfRenderTrace,'filtrado_indicadores');
    const sortedRows=sportingListSort(rows,v=>({category:v.categoryName,team:v.teamName,name:v.name,id:v.id}));
    const pageRows=pagedRows('club',sortedRows);
    $('#adminTable').innerHTML=pageRows.items.length?pageRows.items.map(v=>{
      const pending=operationPendingLabels(v),med=remoteMedicalEvaluation(v),economic=can('economy.read_all')?economicState(v):null;
      return `<tr class="admin-row" data-id="${esc(v.id)}" tabindex="0"><td><strong>${esc(v.name)}</strong></td><td>${esc(v.categoryName)}</td><td>${esc(v.teamName)}</td><td><span class="workflow-pill ${esc(v.inscription?.estado||'')}">${esc(remotePlayerStateLabel(v))}</span></td><td>${pending.length?esc(pending.join(' · ')):'—'}</td><td>${economic?`<span class="status ${economic.ok?'complete':'pending'}">${esc(economic.label)}</span>`:'—'}</td><td><span class="status ${medicalVisualClass(med)}">${esc(med.label)}</span></td></tr>`;
    }).join(''):'<tr><td colspan="7">No hay jugadores que coincidan con los filtros.</td></tr>';
    perf01aCheckpoint(perfRenderTrace,'tabla_dom');
    $$('.admin-row').forEach(r=>{r.onclick=()=>{activeAdminPlayerTab=fichasOpenContextTab();return useFast?openFastFichasDetail(r.dataset.id):openRemoteAdminPlayer(r.dataset.id)};r.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activeAdminPlayerTab=fichasOpenContextTab();if(useFast)openFastFichasDetail(r.dataset.id);else openRemoteAdminPlayer(r.dataset.id)}}});
    renderListPagination('club',rows.length,listPlayers.length,()=>renderRemoteClub({silent:true,refresh:false}));
    const operational=listPlayers.filter(v=>fichasSeasonIncludes(v));$('#statPlayers').textContent=operational.length;$('#statComplete').textContent=operational.filter(v=>remoteFederationReadiness(v).isReady).length;$('#statDocs').textContent=operational.filter(v=>!federationDocsComplete(v)).length;$('#statReview').textContent=operational.filter(v=>fichasNeedsReview(v)).length;$('#statMedical90').textContent=operational.filter(v=>remoteMedicalEvaluation(v).key==='soon').length;$('#statAdult30').textContent=operational.filter(v=>{const d=v.birth?dayDiff(isoToday(),addYears(v.birth,18)):null;return d!==null&&d>=0&&d<=30}).length;if(currentRole!=='coach')$('#statPaymentPending').textContent=operational.filter(v=>!economicState(v).ok).length;updateQuickFilterUI();
    perf01aCheckpoint(perfRenderTrace,'paginacion_y_kpis');
    if(perfRenderTrace)requestAnimationFrame(()=>requestAnimationFrame(()=>perf01aCheckpoint(perfRenderTrace,'pintado_dos_frames')));
  }catch(err){console.error('Carga fichas Supabase',err);if(!silent){$('#adminTable').innerHTML=`<tr><td colspan="7">No se pudieron cargar las fichas: ${esc(err.message||err)}</td></tr>`;const board=$('#fch4ControlBoard');if(board)board.innerHTML=`<p class="ops-empty" role="alert">No se pudo actualizar el Centro de Control: ${esc(err.message||err)}</p>`;}if(options?.requireFresh)throw err}
}

function perf01aConflictMessage(error){
  const detail=String(error?.message||error||'');
  const messages={
    PERF01A_REVISION_CONFLICT:'Los datos han cambiado desde que abriste esta ficha. Ciérrala y vuelve a abrirla antes de guardar.',
    PERF01A_INSCRIPTION_CHANGED:'La inscripción ha cambiado. Recarga la ficha antes de guardar.',
    PERF01A_DOCUMENTATION_NOT_VALIDATED:'Valida todos los documentos obligatorios antes de avanzar.',
    PERF01A_FEDERATION_READINESS_BLOCKED:'Para tramitar la ficha faltan requisitos de documentación, equipo o economía.',
    PERF01A_VALIDATE_DATA_FIRST:'Primero debe validar el Club los datos personales del jugador.',
    PERF01A_CORRECTION_REASON_REQUIRED:'Indica el motivo de la devolución antes de enviarla.',
    PERF01A_PROFILE_UNAUTHORIZED:'El perfil seleccionado no está autorizado para modificar esta ficha.',
    PERF01A_STATE_TERMINAL:'Esta inscripción está cerrada o tramitada. No puede modificarse desde este formulario.',
    PERF01A_PLAYER_INACTIVE:'El jugador está inactivo. Revisa primero su actividad.',
    FCH3E_ACTIVITY_REASON_REQUIRED:'Indica un motivo concreto de entre 12 y 500 caracteres para cambiar la actividad.',
    PERF01A_STATE_TRANSITION_DENIED:'La transición solicitada no es válida desde el estado actual.'
  };
  const code=Object.keys(messages).find(k=>detail.includes(k));
  return code?messages[code]:detail;
}
async function updateRemoteInscriptionState(player,newState,comment,observaciones=null){
  const ins=player?.inscription,grant=activeProfileForRole()?.grantId;
  if(!ins||!grant||!can('players.manage'))throw new Error('No hay inscripción o perfil autorizado.');
  if(!Number.isSafeInteger(ins.perf01a_revision))throw new Error('La revisión de la inscripción no está cargada. Reabre la ficha.');
  const context=clubLoadContextKey();
  const {data,error}=await sb.rpc('perf01a_cambiar_estado_inscripcion_autorizado_v2',{
    p_inscripcion_id:ins.id,p_estado_nuevo:newState,p_revision_esperada:ins.perf01a_revision,
    p_persona_rol_id:grant,p_idempotency_key:crypto.randomUUID(),
    p_observaciones:observaciones,p_comentario:comment||null
  });
  if(error)throw error;
  if(context!==clubLoadContextKey()||grant!==activeProfileForRole()?.grantId)throw new Error('Ha cambiado el perfil o la temporada. Reabre la ficha.');
  ins.estado=data.estado_final;ins.perf01a_revision=data.revision;
  if(observaciones!==null)ins.observaciones=observaciones;
  return data;
}
async function refreshAdminAfterWorkflowWrite(playerId){
  if(activeClubViewId()==='clubView'&&canUseFastFichas()){
    await renderRemoteClub({refresh:true,requireFresh:true});
    await openFastFichasDetail(playerId);
  }else if(activeClubViewId()==='structureView'){
    const rows=await rosterAuthorizedPlayers(),base=rows.find(x=>x.id===playerId);
    if(!base)throw new Error('El jugador ya no figura en las plantillas autorizadas.');
    const detail=await fetchFastFichasDetail(base);
    fichasDetail={key:rosterListContextKey(),id:playerId,value:detail};fichasDetailStale=false;
    await openRemoteAdminPlayer(playerId);
  }else{await renderRemoteClub({refresh:true});await openRemoteAdminPlayer(playerId);}
}
async function loadRemoteHistory(inscriptionId){
  const grant=activeProfileForRole()?.grantId;
  if(!grant||!can('players.manage'))throw new Error('No hay perfil autorizado para consultar el historial administrativo.');
  const {data,error}=await sb.rpc('obtener_historial_administrativo_jugador_v1',{
    p_inscripcion_id:inscriptionId,p_persona_rol_id:grant
  });
  if(error)throw error;
  if(!Array.isArray(data))throw new Error('El historial no tiene el formato esperado.');
  return data;
}
function adminHistoryEventView(row,player){
  const type=String(row.tipo||'');
  const before=String(row.anterior||'');
  const after=String(row.nuevo||'');
  const title=type==='estado'?'Estado: '+remotePlayerStateLabel(player,after)
    :type==='equipo'?'Cambio de equipo'
    :type==='equipo_historico'?'Asignación deportiva histórica'
    :type==='actividad'?(after==='Activo'?'Jugador reactivado':'Jugador desactivado'):'Evento administrativo';
  const detail=type==='estado'?[before?'Anterior: '+remotePlayerStateLabel(player,before):'',row.motivo].filter(Boolean).join(' · ')
    :[before&&type!=='equipo_historico'?before+' → '+after:after,row.motivo].filter(Boolean).join(' · ');
  return {date:String(row.fecha||''),title,detail,actor:String(row.actor||'')};
}
let activeAdminPlayerTab='summary';
function setAdminPlayerTab(tab){
  activeAdminPlayerTab=tab||'summary';
  $$('#adminPlayerTabs [data-player-tab]').forEach(b=>{const active=b.dataset.playerTab===activeAdminPlayerTab;b.classList.toggle('active',active);b.setAttribute('aria-selected',String(active));});
  $$('#adminPlayerModal [data-player-panel]').forEach(p=>p.classList.toggle('active',p.dataset.playerPanel===activeAdminPlayerTab));
  if(activeAdminPlayerTab==='economic')populateEconomicPlayerTab();
}
function updateAdminTabAlerts(v){
  const docs=!federationDocsComplete(v),m=remoteMedicalEvaluation(v),economic=economicState(v),data=!remoteDataValidated(v)||!v.assignment;
  const paidInFull=economic.key==='paid'||economic.key==='not_required';
  const economicNeedsAttention=!paidInFull;
  const economicAmber=economicNeedsAttention&&economic.ok&&!!economic.warning;
  const set=(id,on,amber=false)=>{const el=$(id);if(!el)return;el.hidden=!on;el.classList.toggle('amber',!!amber)};
  set('#tabAlertData',data);set('#tabAlertDocs',docs);set('#tabAlertMedical',!m.apto||m.key==='soon',m.key==='soon');set('#tabAlertEconomic',can('economy.read_all')&&economicNeedsAttention,economicAmber);
}
function populateEconomicPlayerTab(){
  if(!can('economy.read_all'))return;
  const v=fichasDetailFor(selectedRemotePlayerId);if(!v)return;selectedEconomicPlayerId=v.id;const f=$('#economicPlayerForm');if(!f)return;
  $('#economicPlayerCurrent').innerHTML=economicSummaryHtml(v);f.elements.clubberPlayerId.value=v.clubberPlayer?.clubber_id||'';f.elements.clubberTutorId.value=v.clubberTutor?.clubber_id||'';f.elements.paymentAmount.value='';const paymentMethodSelect=f.elements.paymentMethod;paymentMethodSelect.innerHTML=PAYMENT_FEATURES.manualMethods.filter(m=>m.enabled).map(m=>`<option value="${esc(m.value)}">${esc(m.label)}</option>`).join('');paymentMethodSelect.value='efectivo';f.elements.paymentDate.value=isoToday();f.elements.paymentReference.value='';f.elements.paymentNotes.value='';const cfg=v.economicConfig;$('#installmentValidationSummary').textContent=v.economic?.fraccionamiento_clubber_validado?`✓ Validado el ${v.economic.fecha_validacion_fraccionamiento?formatDateTime(v.economic.fecha_validacion_fraccionamiento):''}`:(cfg?.admite_fraccionamiento?'Pendiente de validar en Cluber.':'Este equipo no admite fraccionamiento.');$('#validateClubberInstallments').disabled=!cfg?.admite_fraccionamiento||!!v.economic?.fraccionamiento_clubber_validado;$('#revokeClubberInstallments').disabled=!v.economic?.fraccionamiento_clubber_validado;$('#economicPaymentsHistory').innerHTML=(v.payments||[]).length?v.payments.map(p=>`<div class="history-item"><strong>${moneyEUR(p.importe)} · ${esc(p.metodo==='efectivo'?'Efectivo':p.metodo==='clubber'?'Cluber':'Otro')}</strong><span>${fmt(p.fecha_pago)} · ${esc(p.estado)}${p.referencia_externa?' · '+esc(p.referencia_externa):''}</span></div>`).join(''):'<div class="meta">Sin pagos registrados.</div>';
}
async function openRemoteAdminPlayer(id){
  if(currentRole==='coach'||!can('players.manage'))return;
  if(activeClubViewId()==='clubView'&&canUseFastFichas()&&(!fichasDetailFor(id)||fichasDetailStale))return openFastFichasDetail(id);
  const v=fichasDetailFor(id);if(!v)return;selectedRemotePlayerId=id;selectedPlayerId=id;
  const detailContext=canUseFastFichas()&&activeClubViewId()==='clubView'?fichasListContextKey():null,detailSerial=fichasDetailSerial;
  const historicReadOnly=activeClubViewId()==='clubView'&&fichasHistoricalSeason();
  const readOnlyView=!can('players.manage')||historicReadOnly,canReadEconomy=can('economy.read_all'),canManagePayments=can('economy.payments.manage');
  // Undo only the disables that a previous historical inspection introduced.
  $$('#adminPlayerModal [data-fichas-historical-lock]').forEach(el=>{el.disabled=false;delete el.dataset.fichasHistoricalLock;});
  const economicTab=$('#economicPlayerTabButton'),economicPanel=$('#economicPlayerPanel'),workflowSection=$('#playerWorkflowSection'),returnSection=$('#playerReturnSection');
  if(economicTab)economicTab.style.display=canReadEconomy?'':'none';if(economicPanel)economicPanel.style.display=canReadEconomy?'':'none';if(workflowSection)workflowSection.style.display=readOnlyView?'none':'';if(returnSection)returnSection.style.display=readOnlyView?'none':'';
  if($('#openMedicalFromPlayer'))$('#openMedicalFromPlayer').style.display=readOnlyView?'none':'';
  if($('#togglePlayerActive'))$('#togglePlayerActive').style.display=readOnlyView?'none':'';
  if(!canReadEconomy&&activeAdminPlayerTab==='economic')activeAdminPlayerTab='summary';
  $('#adminPlayerName').textContent=v.name;$('#adminPlayerCategory').textContent=`${v.categoryName} · ${activeClubViewId()==='clubView'?fichasManagementSeason()?.name||'':dbActiveSeason()?.name||''}`;$('#adminPlayerSource').textContent=historicReadOnly?'Consulta histórica de temporada · solo lectura':'Datos reales de Supabase';$('#adminPlayerData').textContent=remotePersonalDataStatus(v).label;{const dp=federationDocsProgress(v);$('#adminPlayerDocs').textContent=`${dp.pct}% · ${dp.valid}/${dp.total} requisitos validados`;}{const ms=remoteMedicalEvaluation(v);$('#adminPlayerMedical').textContent=ms.apto?`Apto para jugar · ${ms.label}`:ms.label;$('#adminPlayerMedical').className=ms.apto?(ms.key==='soon'?'warn-text':'ok-text'):'error-text';}$('#adminPlayerFed').textContent=remotePlayerStateLabel(v);$('#playerOperationalStatus').textContent=v.active?'Activo':'Inactivo';$('#togglePlayerActive').textContent=v.active?'Marcar como inactivo':'Reactivar jugador';
  $('#representationSummary').innerHTML=(v.representation?`<div><strong>${esc(v.tutorName)}</strong><div class="meta">Representación activa desde ${fmt(v.representation.fecha_desde)}${v.representation.excepcion_representacion_adulto?' · excepción jurídica':''}</div></div><span class="status complete">Activa</span>`:(v.birth&&ageOn(v.birth)>=18?'<div><strong>Autorrepresentación</strong><div class="meta">Jugador mayor de edad · gestiona directamente su ficha.</div></div><span class="status complete">Activa</span>':'<div><strong>⚠ Sin representante activo</strong></div>'))+`<div class="checklist compact-person-data"><div class="check"><span>Fecha de nacimiento</span><strong>${fmt(v.birth)}</strong></div><div class="check"><span>Correo</span><strong>${esc(v.playerEmail||'—')}</strong></div><div class="check"><span>Teléfono</span><strong>${esc(v.playerPhone||'—')}</strong></div><div class="check"><span>DNI/NIE</span><strong>${v.childDocumentNumber?esc(String(v.childDocumentType||'').toUpperCase()+' · '+v.childDocumentNumber):'—'}</strong></div></div>`;
  // FCH-3E/I5: only an explicit Administrator profile can change legal representation.
  const representationAdmin=currentRole==='admin'&&currentUser?.source==='supabase'&&can('players.manage')&&!historicReadOnly;
  $('#changeTutorButton').style.display=representationAdmin&&ageOn(v.birth)!==null&&ageOn(v.birth)<18?'':'none';
  $('#selfRepresentationButton').style.display=representationAdmin?'':'none';
  const state=v.inscription?.estado||'pendiente_revision_inicial';const categoryId=v.inscription?.categoria_id;const teamOptions=dbSeasonTeams().filter(t=>(historicReadOnly||t.active)&&(!categoryId||t.categoryId===categoryId));$('#adminTeam').innerHTML='<option value="">Sin equipo asignado</option>'+teamOptions.map(t=>`<option value="${t.id}">${esc(t.name)}${t.modality?' · '+esc(t.modality):''}</option>`).join('');$('#adminTeam').value=v.assignment?.equipo_id||'';
  const canAssign=!['pendiente_revision_inicial','devuelta_familia','cancelada'].includes(state);
  const canManageTeam=can('players.manage')&&!historicReadOnly;
  $('#adminTeam').disabled=!canAssign||!canManageTeam;
  $('#saveTeamAssignment').disabled=!canAssign||!canManageTeam;
  const teamAssignHelp=state==='pendiente_revision_inicial'
    ?'Pendiente de revisión inicial. Antes de asignar un equipo, el Club debe validar los datos personales desde Resumen → Tramitación.'
    :state==='devuelta_familia'
      ?'La inscripción está pendiente de correcciones. Primero deben revisarse y validarse los datos personales.'
      :state==='cancelada'
        ?'La inscripción está cancelada. No se puede asignar un equipo.'
        :!canManageTeam
          ?'Este perfil no tiene permiso para modificar asignaciones.'
          :'El equipo queda asociado a esta inscripción y conserva el histórico de cambios.';
  $('#teamAssignHint').textContent=teamAssignHelp;
  const validationShortcut=$('#teamAssignValidationShortcut');
  if(validationShortcut)validationShortcut.hidden=!(canManageTeam&&state==='pendiente_revision_inicial');
  $('#teamAssignmentHistory').innerHTML=v.assignment?`<div class="history-item"><strong>${esc(v.teamName)}</strong><span>Desde ${fmt(v.assignment.fecha_desde)}</span></div>`:'<div class="meta">Sin asignación deportiva.</div>';
  const adultSelf=remotePlayerIsAdult(v)&&!v.representation;const states=[['pendiente_revision_inicial','Pendiente de revisión inicial'],['devuelta_familia',adultSelf?'Correcciones solicitadas':'Devuelta a la familia'],['datos_validados','Datos validados'],['documentacion_validada','Documentación validada'],['lista_para_federar','Listo para federar'],['ficha_tramitada','Ficha tramitada']];$('#adminWorkflow').innerHTML=states.map(([k,l])=>`<option value="${k}">${l}</option>`).join('');$('#adminWorkflow').value=state;$('#adminWorkflow').disabled=readOnlyView;$('#saveWorkflow').disabled=readOnlyView;const primary=workflowPrimaryMeta(v);const autoState=['datos_validados','documentacion_validada'].includes(state);let primaryText=primary.text;if(state==='datos_validados')primaryText=`El estado avanza automáticamente al validar todos los requisitos documentales. Ahora hay ${federationDocsProgress(v).valid}/${federationDocsProgress(v).total} validados.`;if(state==='documentacion_validada')primaryText='Documentación completa. El sistema marcará automáticamente “Listo para federar” cuando equipo y situación económica estén habilitados.';$('#workflowActionContext').innerHTML=`<strong>${esc(remotePlayerStateLabel(v))}</strong><p>${esc(primaryText)}</p>`;$('#advanceStatus').textContent=primary.label;$('#advanceStatus').hidden=autoState;$('#advanceStatus').disabled=readOnlyView||['ficha_tramitada','cancelada'].includes(state)||autoState;
  $('#returnMessage').value=state==='devuelta_familia'?(v.inscription?.observaciones||''):'';$('#returnToFamily').disabled=readOnlyView||(!v.representation&&!adultSelf);$('#returnSectionTitle').textContent=adultSelf?'Solicitar correcciones al jugador':'Solicitar correcciones a la familia';$('#returnSectionText').textContent=adultSelf?'Indica exactamente qué información debe corregir o completar el jugador.':'Indica exactamente qué información debe corregir o completar la familia.';$('#returnToFamily').textContent=adultSelf?'↩ Solicitar correcciones al jugador':'↩ Solicitar correcciones a la familia';$('#returnHint').textContent=v.representation?'La familia verá este mensaje en su ficha.':adultSelf?'El jugador recibirá la solicitud en su propia ficha y por correo si tiene dirección informada.':'No hay un tutor activo ni autorrepresentación disponible.';
  renderAdminFederationRequirements(v);$('#adminFederationReadiness').innerHTML=readinessProgressHtml(v);$$('#adminFederationReadiness .tab-jump').forEach(x=>{const go=()=>setAdminPlayerTab(x.dataset.jumpTab);x.onclick=go;x.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}});updateAdminTabAlerts(v);const msTab=remoteMedicalEvaluation(v);$('#adminMedicalTabSummary').innerHTML=`<div class="checklist"><div class="check"><span>Estado</span><strong>${esc(msTab.label)}</strong></div>${v.medical?`<div class="check"><span>Último reconocimiento</span><strong>${fmt(v.medical.fecha_reconocimiento)}</strong></div><div class="check"><span>Válido hasta</span><strong>${fmt(v.medical.fecha_valido_hasta)}</strong></div>`:''}${v.appointment?`<div class="check"><span>Próxima cita</span><strong>${esc(formatDateTime(v.appointment.fecha_hora))}</strong></div>`:''}</div>`;
  try{const hist=await loadRemoteHistory(v.inscription.id);if(detailContext&&(detailContext!==fichasListContextKey()||detailSerial!==fichasDetailSerial||fichasDetail?.id!==id||activeClubViewId()!=='clubView'))return;const events=hist.map(h=>adminHistoryEventView(h,v));for(const r of (v.representationHistory||[])){if(r.fecha_desde)events.push({date:String(r.fecha_desde),title:'Representación iniciada',detail:`${r.representativeName}${r.motivo_alta?' · '+r.motivo_alta:''}`});if(r.fecha_hasta)events.push({date:String(r.fecha_hasta),title:r.motivo_fin==='Mayoria de edad'?'Mayoría de edad / fin de representación':'Fin de representación',detail:`${r.representativeName}${r.motivo_fin?' · '+r.motivo_fin:''}${r.motivo_fin==='Mayoria de edad'?' · El jugador pasa a autorrepresentación.':''}`})}events.sort((a,b)=>b.date.localeCompare(a.date));$('#playerHistory').innerHTML=events.length?events.map(e=>`<div class="history-item"><strong>${esc(e.title)}</strong><span>${esc(/T\d{2}:\d{2}/.test(e.date||'')?formatDateTime(e.date):fmt(String(e.date||'').slice(0,10)))}${e.detail?' · '+esc(e.detail):''}${e.actor?' · Por '+esc(e.actor):''}</span></div>`).join(''):'<div class="meta">Sin movimientos registrados.</div>'}catch(err){if(detailContext&&(detailContext!==fichasListContextKey()||detailSerial!==fichasDetailSerial))return;$('#playerHistory').innerHTML='<div class="meta">No se pudo cargar el histórico.</div>'}
  if(detailContext&&(detailContext!==fichasListContextKey()||detailSerial!==fichasDetailSerial||fichasDetail?.id!==id||activeClubViewId()!=='clubView'))return;
  if(historicReadOnly){
    $$('#adminPlayerModal button, #adminPlayerModal input, #adminPlayerModal select, #adminPlayerModal textarea').forEach(el=>{
      if(el.id==='closeAdminModal'||el.matches('[data-player-tab], .tab-jump'))return;
      if(!el.disabled){el.dataset.fichasHistoricalLock='1';el.disabled=true;}
    });
  }
  setAdminPlayerTab(activeAdminPlayerTab||'summary');if(!$('#adminPlayerModal').open)$('#adminPlayerModal').showModal();
}
function openAdminPlayer(id){if(currentUser?.source==='supabase')return openRemoteAdminPlayer(id);showAppMessage('Esta ficha pertenece al prototipo local.');}
// Backend 115 authorized facade delegates to the canonical 112 atomic assignment API: optimistic revision,
// idempotency, active-grant validation, auditing and interval exclusivity.
async function perf01aChangeTeamForInscription(inscriptionId,teamId,motive){
  if(!can('players.manage')||!activeProfileForRole()?.grantId||!inscriptionId||
    activeClubViewId()==='clubView'&&fichasHistoricalSeason())throw new Error('No autorizado para asignar equipo');
  const context=clubLoadContextKey(),grant=activeProfileForRole().grantId;
  const {data:ins,error:readError}=await sb.from('inscripciones').select('perf01a_revision').eq('id',inscriptionId).single();
  if(readError)throw readError;
  if(context!==clubLoadContextKey()||grant!==activeProfileForRole()?.grantId)throw new Error('Ha cambiado el perfil o la temporada. Reabre la ficha.');
  const {data,error}=await sb.rpc('perf01a_cambiar_equipo_autorizado_v2',{
    p_inscripcion_id:inscriptionId,p_equipo_nuevo_id:teamId||null,
    p_revision_esperada:ins.perf01a_revision,p_persona_rol_id:grant,
    p_idempotency_key:crypto.randomUUID(),p_motivo:motive||'Cambio de equipo'
  });
  if(error)throw error;
  invalidateRosterRead(); // Assignment changed: roster snapshot must be reauthorized/reloaded.
  invalidateFichasRead(); // FAST/legacy must re-read after the authorized write.
  if(context!==clubLoadContextKey())throw new Error('Asignación procesada, pero el contexto ha cambiado: vuelve a abrir la pantalla.');
  return data;
}
async function saveRemoteTeamAssignment(){
  const v=fichasDetailFor(selectedRemotePlayerId);
  if(!v||!can('players.manage')||activeClubViewId()==='clubView'&&fichasHistoricalSeason())return;
  const teamId=$('#adminTeam').value||null;
  if(['pendiente_revision_inicial','devuelta_familia','cancelada'].includes(v.inscription?.estado)){
    showAppMessage('Valida primero la inscripción inicial.');return;
  }
  if((v.assignment?.equipo_id||null)===teamId)return;
  const button=$('#saveTeamAssignment');if(button)button.disabled=true;
  try{
    await perf01aChangeTeamForInscription(v.inscription.id,teamId,teamId?'Cambio de equipo':'Equipo retirado');
    if(activeClubViewId()==='clubView'){
      await renderRemoteClub({refresh:true,requireFresh:true});
      // A fresh FAST list has no hydrated detail: explicitly re-fetch this player.
      if(canUseFastFichas())await openFastFichasDetail(v.id);
      else await openRemoteAdminPlayer(v.id);
    }else if(activeClubViewId()==='structureView'){
      // Estructura always inspects the active sporting season, even if the Club
      // management selector points to an old season.
      const rows=await rosterAuthorizedPlayers(),base=rows.find(x=>x.id===v.id);
      if(!base)throw new Error('El jugador ya no figura en las plantillas autorizadas.');
      const detail=await fetchFastFichasDetail(base);
      fichasDetail={key:rosterListContextKey(),id:v.id,value:detail};fichasDetailStale=false;
      await openRemoteAdminPlayer(v.id);
    }
  }catch(err){showAppMessage(`No se ha podido guardar el equipo: ${err.message||err}`)}
  finally{if(button)button.disabled=false}
}
async function advanceRemoteSelected(){
  const v=fichasDetailFor(selectedRemotePlayerId);
  if(!v||!can('players.manage')||activeClubViewId()==='clubView'&&fichasHistoricalSeason())return;
  const order=['pendiente_revision_inicial','datos_validados','documentacion_validada','lista_para_federar','ficha_tramitada'];
  let ix=order.indexOf(v.inscription.estado);if(v.inscription.estado==='devuelta_familia')ix=0;
  const next=order[Math.min(Math.max(ix,0)+1,order.length-1)];
  const gate=validateRemoteFederationGate(v,next);if(gate){await showAppMessage(gate,{title:'Requisitos pendientes',tone:'warning'});return;}
  try{await updateRemoteInscriptionState(v,next,`Estado avanzado por ${currentUser.name}`,next==='datos_validados'?'':v.inscription.observaciones);await refreshAdminAfterWorkflowWrite(v.id);}
  catch(err){await showAppMessage(perf01aConflictMessage(err),{title:'No se pudo avanzar',tone:'warning'});}
}
async function setRemoteWorkflowSelected(){
  const v=fichasDetailFor(selectedRemotePlayerId);
  if(!v||!can('players.manage')||activeClubViewId()==='clubView'&&fichasHistoricalSeason())return;
  const next=$('#adminWorkflow').value;if(!next)return;
  if(next==='devuelta_familia'){await returnRemoteSelected();return;}
  const gate=validateRemoteFederationGate(v,next);
  if(gate){await showAppMessage(gate,{title:'Requisitos pendientes',tone:'warning'});$('#adminWorkflow').value=v.inscription.estado;return;}
  try{await updateRemoteInscriptionState(v,next,`Estado cambiado manualmente por ${currentUser.name}`,'');await refreshAdminAfterWorkflowWrite(v.id);}
  catch(err){$('#adminWorkflow').value=v.inscription.estado;await showAppMessage(perf01aConflictMessage(err),{title:'No se pudo guardar',tone:'warning'});}
}
async function returnRemoteSelected(){
  const v=fichasDetailFor(selectedRemotePlayerId);
  if(!v||!can('players.manage')||activeClubViewId()==='clubView'&&fichasHistoricalSeason())return;
  const msg=$('#returnMessage').value.trim(),adultSelf=remotePlayerIsAdult(v)&&!v.representation;
  if(!msg){await showAppMessage(adultSelf?'Indica qué debe revisar el jugador.':'Indica qué debe revisar la familia.');return;}
  if(!v.representation&&!adultSelf){await showAppMessage('El jugador no tiene tutor activo ni puede autorrepresentarse.');return;}
  const button=$('#returnToFamily');if(button?.disabled)return;const oldText=button?.textContent||'';
  if(button){button.disabled=true;button.textContent='Guardando…';}
  try{
    await updateRemoteInscriptionState(v,'devuelta_familia',`Solicitud de correcciones por ${currentUser.name}`,msg);
    $('#adminPlayerModal').close();await renderRemoteClub({refresh:true});
    await showAppMessage(adultSelf?'Solicitud registrada. El aviso al jugador se gestionará automáticamente.':'Solicitud registrada. El aviso a la familia se gestionará automáticamente.',{tone:'success'});
  }catch(err){await showAppMessage(perf01aConflictMessage(err),{title:'No se pudieron solicitar las correcciones',tone:'warning'});}
  finally{if(button){button.disabled=false;button.textContent=oldText;}}
}
// FCH-3E/I6: one operative-state change at a time per player. Confirm the
// named action and its reason before the canonical CAS/audit/idempotent RPC.
const remoteActivityChangesInFlight=new Set();
async function toggleRemotePlayerActive(){
  const v=fichasDetailFor(selectedRemotePlayerId),grant=activeProfileForRole()?.grantId;
  if(currentUser?.source!=='supabase'||!v||!grant||!can('players.manage')||
     activeClubViewId()==='clubView'&&fichasHistoricalSeason()||remoteActivityChangesInFlight.has(v.id))return;
  if(!Number.isSafeInteger(v.playerRevision)){
    await showAppMessage('La revisión del jugador no está cargada. Reabre la ficha.',{tone:'warning'});return;
  }
  const id=v.id,wasActive=v.active===true,next=!wasActive,revision=v.playerRevision;
  const context=clubLoadContextKey(),button=$('#togglePlayerActive');
  const action=next?'reactivación':'baja operativa';
  remoteActivityChangesInFlight.add(id);
  if(button)button.disabled=true;
  let saved=false;
  try{
    const entered=await showAppPrompt(
      `Indica el motivo de la ${action} de ${v.name}. Quedará registrado en la auditoría y en el histórico administrativo (12 a 500 caracteres).`,
      {eyebrow:'ESTADO OPERATIVO',title:next?'Motivo de reactivación':'Motivo de baja operativa'});
    if(entered===null)return;
    const reason=String(entered).trim();
    if(reason.length<12||reason.length>500){
      await showAppMessage('El motivo debe contener entre 12 y 500 caracteres.',{tone:'warning'});return;
    }
    const confirmed=await showAppConfirm({
      eyebrow:'ESTADO OPERATIVO',title:next?'Confirmar reactivación':'Confirmar baja operativa',
      tone:next?'default':'warning',confirmLabel:next?'Reactivar jugador':'Confirmar baja',cancelLabel:'Cancelar',
      message:`Jugador: ${v.name}\nOperación: ${next?'Reactivar':'Marcar como inactivo'}\nMotivo: ${reason}\n\nEsta acción solo modifica el estado operativo. No cancela ni valida fichas federativas, reconocimientos médicos, equipos o pagos. ${next?'La reactivación NO confirma que el jugador sea alineable.':'El jugador dejará de aparecer en las plantillas operativas.'}`
    });
    if(!confirmed)return;
    const current=fichasDetailFor(id);
    if(currentRole==='coach'||currentUser?.source!=='supabase'||!can('players.manage')||
       selectedRemotePlayerId!==id||context!==clubLoadContextKey()||grant!==activeProfileForRole()?.grantId||
       activeClubViewId()==='clubView'&&fichasHistoricalSeason()||
       !current||current.active!==wasActive||current.playerRevision!==revision)
      throw new Error('El perfil, el jugador o su revisión han cambiado. Reabre la ficha antes de continuar.');
    if(button)button.textContent=next?'Reactivando…':'Registrando baja…';
    const {error}=await sb.rpc('perf01a_cambiar_actividad_jugador_autorizado_v2',{
      p_jugador_id:id,p_activo_nuevo:next,p_revision_esperada:revision,
      p_persona_rol_id:grant,p_idempotency_key:crypto.randomUUID(),p_motivo:reason
    });
    if(error)throw error;
    saved=true;
    invalidateRosterRead();invalidateFichasRead();
    if(context!==clubLoadContextKey()||grant!==activeProfileForRole()?.grantId){
      await showAppMessage('El cambio se ha guardado, pero has cambiado de perfil o temporada. Reabre la ficha para consultar el estado actualizado.',{tone:'warning'});return;
    }
    await refreshAdminAfterWorkflowWrite(id);
    await showAppMessage(next?'Jugador reactivado. Comprueba por separado ficha federativa y reconocimiento médico antes de considerarlo alineable.':'Baja operativa registrada. El historial y los documentos se conservan.',
      {title:next?'Reactivación registrada':'Baja registrada',tone:'success'});
  }catch(err){
    await showAppMessage(saved
      ?'La operación se ha guardado, pero no se pudo actualizar la pantalla. Reabre la ficha para comprobar el estado.'
      :perf01aConflictMessage(err),{title:saved?'Actualización pendiente':'No se cambió la actividad',tone:'warning'});
  }finally{
    remoteActivityChangesInFlight.delete(id);
    if(button?.isConnected){button.disabled=false;
      if(!saved)button.textContent=wasActive?'Marcar como inactivo':'Reactivar jugador';
      else if(button.textContent==='Reactivando…'||button.textContent==='Registrando baja…')
        button.textContent=next?'Marcar como inactivo':'Reactivar jugador';
    }
  }
}
function playerEmailIsRequired(birth,personId=''){const age=ageOn(birth);return (age!==null&&age>=16&&age<18)||familyCoachConsentsFor(personId).some(x=>['pendiente_email','pendiente','aceptada'].includes(x.estado))}
function playerDocumentIsRequired(birth){const age=ageOn(birth);return age!==null&&age>=14&&age<18}
function syncPlayerRequirements(){const f=$('#playerForm');if(!f)return;const p=editingPlayerId?remoteFamilyPlayers.find(x=>x.id===editingPlayerId):null,birth=String(f.elements.birth?.value||''),emailRequired=playerEmailIsRequired(birth,p?.personId||''),docRequired=playerDocumentIsRequired(birth);if(f.elements.playerEmail)f.elements.playerEmail.required=emailRequired;if(f.elements.playerEmailConfirm)f.elements.playerEmailConfirm.required=emailRequired;const label=$('#playerEmailRequirementLabel'),confirmLabel=$('#playerEmailConfirmRequirementLabel'),hint=$('#playerEmailHint');if(label)label.textContent=emailRequired?'(obligatorio)':'(opcional hasta los 15 años)';if(confirmLabel)confirmLabel.textContent=emailRequired?'(obligatorio)':'(opcional)';const coachNeeds=familyCoachConsentsFor(p?.personId||'').some(x=>['pendiente_email','pendiente','aceptada'].includes(x.estado));if(hint)hint.textContent=emailRequired?(coachNeeds?'Correo obligatorio para ejercer como entrenador menor.':'Necesitamos un correo propio del jugador para continuar con su gestión y preparar su autonomía digital.'):'Será obligatorio desde los 16 años y también para ejercer como entrenador menor.';if(f.elements.dni)f.elements.dni.required=docRequired;if(f.elements.childDocumentType)f.elements.childDocumentType.required=docRequired;const dl=$('#childDocumentRequirementLabel'),dtl=$('#childDocumentTypeRequirementLabel'),dh=$('#childDocumentHint');if(dl)dl.textContent=docRequired?'(obligatorio)':'(opcional hasta los 13 años)';if(dtl)dtl.textContent=docRequired?'(DNI/NIE obligatorio)':'(opcional hasta los 13 años)';if(dh)dh.textContent=docRequired?'DNI o NIE obligatorio a partir de los 14 años.':'DNI/NIE obligatorio a partir de los 14 años.'}
const syncPlayerEmailRequirement=syncPlayerRequirements;
// FCH-3E/I3: editable identity comes exclusively from personas' separate fields.
// A displayed full name is never a lossless source for names with spaces.
function remotePlayerIdentityParts(player){
  return {
    firstName:String(player?.firstName??''),
    surname1:String(player?.surname1??''),
    surname2:String(player?.surname2??'')
  };
}
async function openSelfPlayerEdit(id){
  const p=remoteFamilyPlayers.find(x=>x.id===id);if(!p||currentRole!=='player')return;
  const correctionMode=p.inscription?.estado==='devuelta_familia';
  const parts=remotePlayerIdentityParts(p),dlg=document.createElement('dialog');
  const correctionHtml=correctionMode?`<div class="family-alert correction-context"><strong>Correcciones solicitadas por el club</strong><p>${esc(p.inscription?.observaciones||'Revisa los datos de tu ficha y confirma que son correctos.')}</p></div>`:'';
  ModalUI.mount(dlg,{size:'default',eyebrow:correctionMode?'Revisión de ficha':'Mi ficha',title:correctionMode?'Revisar y responder al club':'Modificar mis datos',subtitle:correctionMode?'Revisa la indicación del club. Puedes confirmar los datos aunque no necesites modificar ningún campo.':'Los cambios sensibles vuelven a dejar la ficha pendiente de revisión por el club. El correo se cambia desde Perfil.',body:`<form class="admin-detail self-player-form">${correctionHtml}<div class="form-grid app-form-grid"><label>Nombre<input name="name" required value="${esc(parts.firstName)}"></label><label>Primer apellido<input name="surname1" required value="${esc(parts.surname1)}"></label><label>Segundo apellido<input name="surname2" value="${esc(parts.surname2)}"></label><label>Fecha de nacimiento<input name="birth" type="date" required value="${esc(p.birth||'')}"></label><label>Teléfono<input name="phone" type="tel" value="${esc(p.playerPhone||'')}"></label><label>Correo electrónico<input value="${esc(p.playerEmail||'')}" readonly class="readonly-field"><small>Se modifica desde Perfil.</small></label><label>Tipo de documento<select name="docType"><option value="dni">DNI</option><option value="nie">NIE</option></select></label><label>Número de documento<input name="docNumber" required value="${esc(p.childDocumentNumber||'')}"></label></div><div class="modal-actions app-modal__actions"><button type="button" class="secondary close-self">Cancelar</button><button type="submit" class="primary">${correctionMode?'✓ Guardar y enviar al club para revisión':'Guardar cambios'}</button></div></form>`});
  document.body.appendChild(dlg);dlg.querySelector('[name="docType"]').value=['dni','nie'].includes(p.childDocumentType)?p.childDocumentType:'dni';dlg.querySelectorAll('.close-self').forEach(x=>x.onclick=()=>ModalUI.close(dlg));
  dlg.querySelector('form').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.currentTarget),docType=String(fd.get('docType')||''),docNumber=normDni(fd.get('docNumber')||''),name=String(fd.get('name')||'').trim(),surname1=String(fd.get('surname1')||'').trim(),surname2=String(fd.get('surname2')||'').trim(),birth=String(fd.get('birth')||''),phone=String(fd.get('phone')||'').trim();const de=validateSpanishIdentity(docType,docNumber,{required:true});if(de){showAppMessage(de);return}const oldParts=remotePlayerIdentityParts(p),sensitiveChanged=name!==oldParts.firstName||surname1!==oldParts.surname1||surname2!==oldParts.surname2||birth!==String(p.birth||'')||docType!==String(p.childDocumentType||'').toLowerCase()||docNumber!==normDni(p.childDocumentNumber||'');const contactChanged=phone!==String(p.playerPhone||'').trim(),anyChanged=sensitiveChanged||contactChanged;if(!correctionMode&&!anyChanged){showAppMessage('No hay cambios que guardar.');return}const submit=e.currentTarget.querySelector('[type="submit"]');const originalText=submit.textContent;submit.disabled=true;submit.textContent=correctionMode?'Enviando al club…':'Guardando…';try{const rpc=correctionMode?'responder_correcciones_jugador':'actualizar_jugador_autorrepresentado';const {error}=await sb.rpc(rpc,{p_nombre:name,p_primer_apellido:surname1,p_segundo_apellido:surname2||null,p_fecha_nacimiento:birth,p_telefono:phone||null,p_tipo_documento:docType,p_numero_documento:docNumber});if(error)throw error;ModalUI.close(dlg);await renderRemoteFamily();showAppMessage(correctionMode?'Correcciones enviadas al club para revisión.':sensitiveChanged?'Datos identificativos actualizados. La ficha queda pendiente de revisión por el club.':'Datos de contacto actualizados.')}catch(err){showAppMessage(`No se han podido guardar los cambios: ${err.message||err}`)}finally{submit.disabled=false;submit.textContent=originalText}};
  dlg.addEventListener('close',()=>dlg.remove(),{once:true});ModalUI.open(dlg);
}
async function openRemoteFamilyEdit(id){
  const p=remoteFamilyPlayers.find(x=>x.id===id);if(!p||currentRole!=='family')return;
  editingPlayerId=id;editingFromCorrection=p.inscription?.estado==='devuelta_familia';
  const parts=remotePlayerIdentityParts(p),f=$('#playerForm');f.reset();
  f.elements.name.value=parts.firstName;f.elements.surname1.value=parts.surname1;f.elements.surname2.value=parts.surname2;f.elements.birth.value=p.birth||'';
  if(f.elements.playerPhone)f.elements.playerPhone.value=p.playerPhone||'';if(f.elements.playerEmail)f.elements.playerEmail.value=p.playerEmail||'';if(f.elements.playerEmailConfirm)f.elements.playerEmailConfirm.value=p.playerEmail||'';
  if(f.elements.childDocumentType&&p.childDocumentType)f.elements.childDocumentType.value=p.childDocumentType;if(f.elements.dni)f.elements.dni.value=p.childDocumentNumber||'';
  f.elements.email.value=currentUser.email||'';f.elements.phone.value=currentUser.phone||'';
  syncGuardianDocumentField();syncPlayerRequirements();
  const federativeLocked=['datos_validados','documentacion_validada','lista_para_federar','ficha_tramitada'].includes(p.inscription?.estado)&&!editingFromCorrection;
  ['name','surname1','surname2','birth','playerEmail','playerEmailConfirm','dni'].forEach(n=>{const el=f.elements[n];if(el)el.readOnly=federativeLocked});const docTypeEl=f.elements.childDocumentType;if(docTypeEl){docTypeEl.style.pointerEvents=federativeLocked?'none':'';docTypeEl.tabIndex=federativeLocked?-1:0;docTypeEl.setAttribute('aria-disabled',federativeLocked?'true':'false')}
  if(federativeLocked){const ctx=$('#playerCorrectionContext'),msg=$('#playerCorrectionMessage');ctx?.classList.remove('hidden');if(msg)msg.textContent='Los datos exigibles para tramitar la ficha ya fueron validados por el club y no pueden modificarse. Los datos de contacto no federativos siguen editables.'}
  $('#playerModalEyebrow').textContent=editingFromCorrection?'Revisión de ficha':'Datos del jugador';
  $('#playerModalTitle').textContent='Revisar datos del jugador';
  const context=$('#playerCorrectionContext'),message=$('#playerCorrectionMessage');
  context?.classList.toggle('hidden',!(editingFromCorrection||federativeLocked));if(message)message.textContent=editingFromCorrection?(p.inscription?.observaciones||'Revisa los datos y confirma que son correctos.'):(federativeLocked?'Los datos exigibles para tramitar la ficha ya fueron validados por el club y no pueden modificarse. Los datos de contacto no federativos siguen editables.':'');
  $('#savePlayer').textContent=editingFromCorrection?'✓ Guardar y enviar al club para revisión':'Guardar cambios';
  refreshCalculatedCategory(f);blockPasteOnEmailConfirm(f);$('#playerModal').showModal();
}

function mustChangeTemporaryPassword(authUser){return authUser?.app_metadata?.must_change_password===true}
async function invokeAccessManager(body){
  if(!sb)throw new Error('No se ha podido cargar Supabase.');
  const {data,error}=await sb.functions.invoke('gestionar-acceso',{body});
  if(error){
    const context=error.context;
    const status=Number(context?.status)||null;
    let bodyError='';let bodyCode='';
    if(context&&typeof context.clone==='function'){
      try{const response=await context.clone().json();bodyError=String(response?.error||response?.message||'');bodyCode=String(response?.code||'');}catch{}
    }
    authDiag('REG_PEOPLE_EDGE_ACCESS_ERROR',{action:String(body?.action||''),status,code:bodyCode||error.name||'edge_error'});
    const fallback=status===401?'La sesión ha caducado o no se ha autenticado correctamente.':status===403?'El usuario no tiene permisos para esta operación.':status===429?'Servicio de invitaciones temporalmente limitado.':status===500?'El servidor no pudo completar la invitación.':error.message||'Error en la gestión de acceso';
    throw new Error(`${bodyError||data?.error||data?.message||fallback}${status?' (HTTP '+status+')':''}`);
  }
  if(data?.error)throw new Error(data.error);
  return data;
}
async function changeOwnPassword(password){
  // La Edge Function actualiza la contraseña y limpia must_change_password.
  // No forzamos refreshSession aquí: en una sesión nacida de una invitación
  // el refresh token puede no estar disponible todavía y Supabase devolvería
  // 'Invalid Refresh Token' aunque la actualización ya se hubiera realizado.
  return await invokeAccessManager({action:'change_own_password',new_password:password});
}
function promptMandatoryPasswordChange(authUser){
  return new Promise(resolve=>{
    const dialog=$('#forcePasswordChangeModal'),form=$('#forcePasswordChangeForm');
    if(!dialog||!form){resolve(authUser);return}
    form.reset();dialog.oncancel=e=>e.preventDefault();
    $('#forcePasswordLogout').onclick=async()=>{await tracedSignOut('force_password_logout');dialog.close();currentUser=null;currentRole=null;showAuth('login');resolve(null)};
    form.onsubmit=async e=>{e.preventDefault();const fd=new FormData(form),p=String(fd.get('password')||''),p2=String(fd.get('password2')||''),btn=form.querySelector('button[type="submit"]');if(p!==p2){showAppMessage('Las contraseñas no coinciden.');return}if(p.length<8){showAppMessage('La contraseña debe tener al menos 8 caracteres.');return}btn.disabled=true;btn.textContent='Actualizando…';try{await changeOwnPassword(p);const {data,error}=await sb.auth.getUser();
      authDiag('REVALIDATE_GET_USER',{reason,error:error?String(error.message||error):null,user_present:Boolean(data?.user)});if(error)throw error;dialog.close();resolve(data.user)}catch(err){showAppMessage(`No se ha podido cambiar la contraseña: ${err.message||err}`)}finally{btn.disabled=false;btn.textContent='Guardar contraseña y continuar'}};
    dialog.showModal();
  });
}
async function prepareAuthenticatedUser(authUser){
  if(!authUser)return null;
  if(mustChangeTemporaryPassword(authUser))return await promptMandatoryPasswordChange(authUser);
  return authUser;
}
function setSimpleTabs(scope,tab){const root=$(scope);if(!root)return;root.querySelectorAll('[data-account-tab]').forEach(b=>b.classList.toggle('active',b.dataset.accountTab===tab));root.querySelectorAll('[data-account-panel]').forEach(p=>p.classList.toggle('active',p.dataset.accountPanel===tab))}
function setMedicalTab(tab){const root=$('#medicalModal');if(!root)return;root.querySelectorAll('[data-medical-tab]').forEach(b=>b.classList.toggle('active',b.dataset.medicalTab===tab));root.querySelectorAll('[data-medical-panel]').forEach(p=>p.classList.toggle('active',p.dataset.medicalPanel===tab))}
function mountAccountProfileModal(){
  const dialog=$('#accountProfileModal');
  if(!dialog||dialog.classList.contains('modal-ui-shell'))return;
  const form=dialog.querySelector('#accountPasswordForm');
  const head=form?.querySelector('.modal-head');
  const tabs=form?.querySelector('.account-tabs');
  if(!form||!head||!tabs)return;
  // Conservar los mismos nodos, IDs, formularios y listeners de autenticacion.
  head.remove();
  tabs.remove();
  form.remove();
  ModalUI.mount(dialog,{size:'wide',eyebrow:'Mi cuenta',title:'Perfil',closeId:'closeAccountProfileModal',
    actions:[{id:'closeAccountProfileFooter',label:'Cerrar'}]});
  const identity=dialog.querySelector('.app-modal__identity');
  const meta=document.createElement('div');meta.className='meta';meta.id='accountProfileMeta';
  identity.append(meta);
  tabs.classList.add('app-modal__tabs');
  dialog.querySelector('.app-modal__head').after(tabs);
  dialog.querySelector('.app-modal__body').append(form);
  dialog.querySelector('#closeAccountProfileFooter')?.addEventListener('click',()=>ModalUI.close(dialog));
}
function openAccountProfile(){
  if(!currentUser)return;const d=$('#accountProfileModal');if(!d)return;
  $('#accountProfileMeta').textContent=currentUser.email||currentUser.name||'';
  $('#accountProfileRoles').innerHTML=availableRoles(currentUser).map(r=>`<span class="role-badge">${esc(roleLabel(r))}</span>`).join('');
  if($('#accountPhone'))$('#accountPhone').value=currentUser.phone||'';const pf=$('#accountPhoneFeedback');if(pf){pf.hidden=true;pf.textContent=''}
  $('#accountPasswordForm').reset();if($('#accountEmail'))$('#accountEmail').value=currentUser.email||'';if($('#accountEmailConfirm'))$('#accountEmailConfirm').value=currentUser.email||'';const ef=$('#accountEmailFeedback');if(ef){ef.hidden=true;ef.textContent=''}const av=$('#selfCoachAvailabilityWrap'),c=coaches.find(x=>x.personId===currentUser.personId||x.userId===currentUser.authUserId),tab=$('#accountAvailabilityTab'),empty=$('#accountNoCoachAvailability');if(av){av.hidden=!c;if(c)renderCoachAvailabilityPanel('#selfCoachAvailabilityPanel',c,{self:true})}if(tab)tab.hidden=!c;if(empty)empty.hidden=!!c;setSimpleTabs('#accountProfileModal','profile');d.showModal();
}
async function createTemporaryAccessForSelectedPerson(){
  if(!can('people.manage'))return;
  const p=dbPersons.find(x=>x.id===selectedPersonAdminId);if(!p)return;
  if(!p.email_contacto){showAppMessage('La Persona necesita un correo electrónico antes de enviar la invitación.');return}
  const roles=remotePersonRoleCodes(p.id);if(!roles.some(r=>['administrador','club','entrenador'].includes(r))){showAppMessage('Asigna primero Administrador, Club o Entrenador.');return}
  const b=$('#createTemporaryAccess');if(b){b.disabled=true;b.textContent='Enviando invitación…'}
  try{
    const data=await invokeAccessManager({action:'invite_internal_user',persona_id:p.id,redirect_to:AUTH_REDIRECT_URL});
    await loadSupabasePersons();renderPersons();await openPersonAdmin(p.id,'access');
    showAppMessage(data.invitation_sent?'Invitación enviada. El usuario podrá establecer su propia contraseña desde el correo recibido.':'La cuenta ya existía y ha quedado vinculada a esta Persona.');
  }catch(err){showAppMessage(`No se ha podido preparar el acceso: ${err.message||err}`)}finally{if(b){b.disabled=false;b.textContent='Enviar invitación de acceso'}}
}

async function getInternalAccessState(personId){
  if(!personId)return null;
  return await invokeAccessManager({action:'get_internal_access_state',persona_id:personId});
}
async function resendInternalInvitationForSelectedPerson(){
  if(!can('people.manage'))return;
  const p=dbPersons.find(x=>x.id===selectedPersonAdminId);if(!p)return;
  const b=$('#resendInternalInvitation');if(b){b.disabled=true;b.textContent='Enviando…'}
  try{
    await invokeAccessManager({action:'resend_internal_invitation',persona_id:p.id,redirect_to:AUTH_REDIRECT_URL});
    await openPersonAdmin(p.id,'access');
    showAppMessage('Nuevo enlace de activación enviado. Utiliza el correo más reciente para establecer la contraseña.');
  }catch(err){showAppMessage(`No se ha podido reenviar el enlace de activación: ${err.message||err}`)}finally{if(b){b.disabled=false;b.textContent='Reenviar enlace de activación'}}
}

function showSessionRestoring(message='Recuperando sesión…'){
  const r=$('#sessionRestoreScreen');if(r){r.classList.remove('hidden');const t=$('#sessionRestoreText');if(t)t.textContent=message}
  $('#authScreen')?.classList.add('hidden');$('#appShell')?.classList.add('hidden');
}
function hideSessionRestoring(){ $('#sessionRestoreScreen')?.classList.add('hidden'); }
function restorePerfMark(name,start){const ms=Math.round(performance.now()-start);authDiag('RESTORE_TIMING',{reason:name,hidden_ms:ms});return ms}

async function restoreSupabaseSession(){
  const t0=performance.now();showSessionRestoring();authDiag('RESTORE_BEGIN',{storage:authStorageSummary()});
  if(!sb){hideSessionRestoring();showAuth('login');showAppMessage('No se ha podido cargar el cliente de Supabase. Comprueba la conexión a Internet.');return;}
  try{
    const tSession=performance.now();
    const {data,error}=await sb.auth.getSession();
    authDiag('RESTORE_GET_SESSION',{error:error?String(error.message||error):null,session:authSessionSummary(data?.session),storage:authStorageSummary(),elapsed_ms:restorePerfMark('getSession',tSession)});
    if(error)throw error;
    let authUser=data.session?.user||null;
    if(!authUser){authDiag('RESTORE_NO_SESSION',{storage:authStorageSummary()});currentUser=null;currentRole=null;localStorage.removeItem(K.sessionRole);hideSessionRestoring();showAuth('login');return;}
    const policyExpiry=appSessionExpiryReason();
    if(policyExpiry==='inactivity'){hideSessionRestoring();await expireLocalSession('inactivity');return;}
    if(policyExpiry==='max_lifetime'){hideSessionRestoring();await expireLocalSession('max_lifetime');return;}
    persistSessionActivity(Number(localStorage.getItem(K.authLastActivity)||Date.now()));
    authUser=await prepareAuthenticatedUser(authUser);if(!authUser){hideSessionRestoring();return;}
    const tIdentity=performance.now();
    currentUser=await loadIdentityWithPending(authUser);restorePerfMark('identity',tIdentity);
    const savedRole=localStorage.getItem(K.sessionRole),roles=availableRoles(currentUser);
    if(currentUser.identityPending||!roles.length){currentRole=null;localStorage.removeItem(K.sessionRole);regPeopleShowOnboarding();return;}
    currentRole=roles.includes(savedRole)?savedRole:(roles[0]||null);
    const tStructure=performance.now();await loadSupabaseStructure();restorePerfMark('structure',tStructure);
    hideSessionRestoring();
    if(roles.length>1&&!savedRole){showRoleChooser();}else{showApp({preserveView:true});await restoreNavigationSnapshot(true);}
    restorePerfMark('total',t0);
  }catch(err){
    authDiag('RESTORE_ERROR',{error:String(err?.message||err),storage:authStorageSummary()});console.error('Supabase session error',err);
    currentUser=null;currentRole=null;hideSessionRestoring();showAuth('login');showAppMessage(`No se ha podido cargar tu perfil: ${err.message||err}`);
  }
}

function setConfirmationContext(email='',message=''){const box=$('#confirmationContext'),input=$('#loginForm')?.elements?.email,text=$('#confirmationContextText');if(!box)return;const value=String(email||input?.value||'').trim().toLowerCase();if(value&&input&&!input.value)input.value=value;if(text)text.textContent=message||`Revisa el correo que enviamos a ${value||'tu dirección'} al registrarte.`;box.classList.remove('hidden')}
function clearConfirmationContext(){const box=$('#confirmationContext');if(box)box.classList.add('hidden')}
function showAuth(mode='login'){ hideSessionRestoring();$('#regPeopleOnboarding')?.classList.add('hidden');$('#authScreen').classList.remove('hidden');$('#appShell').classList.add('hidden');const login=mode==='login';$('#loginForm').classList.toggle('hidden',!login);$('#familySignupForm').classList.toggle('hidden',login);$('#showLogin').classList.toggle('active',login);$('#showFamilySignup').classList.toggle('active',!login);$('#authSeasonLabel').textContent=currentSeason()?.name||'2026/2027';if(!login)clearConfirmationContext() }

let equipmentRows={needs:[],stock:[],purchase:[],orders:[],numbers:[],sizes:[],exceptions:[],packs:[],articles:[],players:[],coaches:[],people:[],teams:[],assignments:[],deliveries:[],seasonPeople:[],stockLots:[],deliverySummary:[],operational:[],providers:null,brands:null,providerSeasons:null,allArticles:null,allPacks:null,packArticles:null,sizingSystems:null,sizingValues:null,articleSizes:null};
let equipmentOrderDraftLines=[];
const EQUIPMENT_TAB_KEY='yebenes:equipment:tab';
const EQUIPMENT_TABS=new Set(['summary','needs','stock','orders','deliveries','config']);
function storedEquipmentTab(){
  try{const v=localStorage.getItem(EQUIPMENT_TAB_KEY);if(v==='numbers'){localStorage.setItem(EQUIPMENT_TAB_KEY,'deliveries');return 'deliveries'}return EQUIPMENT_TABS.has(v)?v:'summary'}catch{return 'summary'}
}
function setEquipmentTab(tab,{persist=true}={}){
  equipmentTab=EQUIPMENT_TABS.has(tab)?tab:'summary';
  if(persist){try{localStorage.setItem(EQUIPMENT_TAB_KEY,equipmentTab)}catch{}}
  $$('[data-equipment-tab]').forEach(x=>x.classList.toggle('active',x.dataset.equipmentTab===equipmentTab));
}
let equipmentTab=storedEquipmentTab();
let equipmentLoadState='idle';
let equipmentLoadError='';
function equipmentAllowed(){return can('equipment.manage')}
async function loadEquipmentData(options={}){
  if(!sb||!equipmentAllowed())return;
  const c=$('#equipmentContent');
  equipmentLoadState='loading';equipmentLoadError='';
  if(c)c.innerHTML='<div class="equipment-load-state"><span class="equipment-spinner" aria-hidden="true"></span><div><strong>Cargando equipaciones…</strong><p>Consultando los datos de la temporada.</p></div></div>';
  try{
    const contextSeason=dbContextSeason();
    const season=contextSeason?.id;
    if(!season)throw new Error('No hay una temporada de contexto disponible en Supabase.');
    const queries=[
      sb.from('equipacion_necesidades').select('*').eq('temporada_id',season),
      sb.from('equipacion_stock_resumen').select('*').eq('temporada_id',season),
      sb.from('equipacion_compra_sugerida').select('*').eq('temporada_id',season),
      sb.from('equipacion_pedidos').select('*').eq('temporada_id',season).order('fecha_pedido',{ascending:false}),
      sb.from('equipacion_dorsales').select('*').eq('temporada_id',season),
      sb.from('equipacion_tallas_persona').select('*').eq('temporada_id',season),
      sb.from('equipacion_tallas_excepcion').select('*'),
      sb.from('equipacion_packs').select('*').eq('temporada_id',season),
      sb.from('equipacion_articulos').select('*').order('nombre',{ascending:true}),
      sb.from('jugadores').select('id,persona_id'),
      sb.from('entrenadores').select('id,persona_id'),
      sb.from('personas').select('id,nombre,primer_apellido,segundo_apellido'),
      sb.from('equipos').select('id,nombre').eq('temporada_id',season),
      sb.from('equipacion_personas_temporada').select('*').eq('temporada_id',season),
      sb.from('equipacion_stock_lotes_disponibles').select('*').eq('temporada_id',season),
      sb.from('equipacion_reparto_resumen').select('*').eq('temporada_id',season),
      sb.from('equipacion_estado_operativo').select('*').eq('temporada_id',season)
    ];
    const timeout=new Promise((_,reject)=>setTimeout(()=>reject(new Error('La consulta está tardando demasiado.')),12000));
    const rs=await Promise.race([Promise.all(queries),timeout]);
    const failed=rs.find(r=>r.error);
    if(failed)throw failed.error;
    const d=rs.map(r=>r.data||[]);
    const needIds=d[0].map(x=>x.id);
    let assignmentRows=[],deliveryRows=[];
    if(needIds.length){
      const ar=await sb.from('equipacion_asignaciones').select('*').in('necesidad_id',needIds);
      if(ar.error)throw ar.error;
      assignmentRows=ar.data||[];
      const assignmentIds=assignmentRows.map(x=>x.id);
      if(assignmentIds.length){
        const dr=await sb.from('equipacion_entregas').select('*').in('asignacion_id',assignmentIds);
        if(dr.error)throw dr.error;
        deliveryRows=dr.data||[];
      }
    }
    d[0].sort((a,b)=>equipmentPersonNameFromRows(a.persona_id,d[11]).localeCompare(equipmentPersonNameFromRows(b.persona_id,d[11]),'es'));
    d[1].sort((a,b)=>(equipmentArticleNameFromRows(a.articulo_id,d[8]).localeCompare(equipmentArticleNameFromRows(b.articulo_id,d[8]),'es')||String(a.talla||'').localeCompare(String(b.talla||''),'es')));
    d[3].sort((a,b)=>String(b.fecha_pedido||'').localeCompare(String(a.fecha_pedido||'')));
    d[4].sort((a,b)=>(equipmentTeamNameFromRows(a.equipo_id,d[12]).localeCompare(equipmentTeamNameFromRows(b.equipo_id,d[12]),'es')||Number(a.dorsal||0)-Number(b.dorsal||0)));
    equipmentRows={needs:d[0],stock:d[1],purchase:d[2],orders:d[3],numbers:d[4],sizes:d[5],exceptions:d[6],packs:d[7],articles:d[8],players:d[9],coaches:d[10],people:d[11],teams:d[12],seasonPeople:d[13],stockLots:d[14],deliverySummary:d[15],operational:d[16],assignments:assignmentRows,deliveries:deliveryRows};
    equipmentLoadState='loaded';
    const requestedTab=options.tab||equipmentTab||storedEquipmentTab();
    setEquipmentTab(requestedTab,{persist:true});
    renderEquipment();
  }catch(err){
    console.error('Carga Equipaciones',err);
    equipmentLoadState='error';equipmentLoadError=err?.message||String(err);
    renderEquipment();
  }
}

function equipmentPersonNameFromRows(personaId,rows){const p=(rows||[]).find(x=>x.id===personaId);return p?[p.nombre,p.primer_apellido,p.segundo_apellido].filter(Boolean).join(' '):'—'}
function equipmentArticleNameFromRows(id,rows){const a=(rows||[]).find(x=>x.id===id);return a?.nombre||a?.codigo||'Artículo'}
function equipmentTeamNameFromRows(id,rows){return (rows||[]).find(x=>x.id===id)?.nombre||'—'}
function equipmentPersonName(personaId){return equipmentPersonNameFromRows(personaId,equipmentRows.people)}
function equipmentArticleName(id){return equipmentArticleNameFromRows(id,equipmentRows.articles)}
function equipmentArticle(id){return equipmentRows.articles.find(x=>x.id===id)||null}
function equipmentArticleShowsDorsal(id){return equipmentArticle(id)?.personalizable_dorsal===true}
function equipmentPackName(id){const p=equipmentRows.packs.find(x=>x.id===id);return p?.nombre||'Sin pack'}
function equipmentSizeRow(personaId){return equipmentRows.sizes.find(x=>x.persona_id===personaId)}
function equipmentGeneralSize(personaId){return equipmentSizeRow(personaId)?.talla_general||'Pendiente'}
function equipmentExceptionCount(personaId){const sizeIds=equipmentRows.sizes.filter(x=>x.persona_id===personaId).map(x=>x.id);return equipmentRows.exceptions.filter(x=>sizeIds.includes(x.talla_persona_id)).length}
function equipmentTeamName(id){return equipmentRows.teams.find(x=>x.id===id)?.nombre||'—'}
function equipmentNeed(id){return equipmentRows.needs.find(x=>x.id===id)}
function equipmentDeliveryForAssignment(id){return equipmentRows.deliveries.find(x=>x.asignacion_id===id)}
function equipmentNumberForNeed(need){return need?.jugador_id?equipmentRows.numbers.find(x=>x.jugador_id===need.jugador_id)||null:null}
function equipmentAssignmentDorsal(a){const d=equipmentNumberForNeed(equipmentNeed(a.necesidad_id));return d?.dorsal??null}
function equipmentAssignmentTeam(a){const d=equipmentNumberForNeed(equipmentNeed(a.necesidad_id));return d?equipmentTeamName(d.equipo_id):'—'}
function equipmentSeasonPersonForNeed(n){return equipmentRows.seasonPeople.find(x=>x.id===n?.persona_temporada_id)||equipmentRows.seasonPeople.find(x=>x.persona_id===n?.persona_id&&x.faceta===n?.faceta)}
function equipmentLifecycleRows(){
  const rows=[...equipmentRows.seasonPeople].sort((a,b)=>equipmentPersonName(a.persona_id).localeCompare(equipmentPersonName(b.persona_id),'es'));
  return rows.map(sp=>{const size=equipmentSizeRow(sp.persona_id),need=equipmentRows.needs.find(n=>n.persona_id===sp.persona_id&&n.faceta===sp.faceta);let stage='Pendiente validación',cls='pending';if(sp.estado==='validada'&&!size?.confirmada_at){stage='Pendiente de tallas';cls='warning'}else if(sp.estado==='validada'&&size?.confirmada_at&&!need){stage='Tallas confirmadas';cls='info'}else if(need){stage='Necesidad confirmada';cls='complete'}else if(sp.estado==='baja'||sp.estado==='rechazada'){stage=sp.estado==='baja'?'Baja':'No validada';cls='muted'}return {sp,size,need,stage,cls}})
}
function equipmentDeliveryGroupRows(){
  const byNeed=new Map();
  (equipmentRows.operational||[]).forEach(op=>{
    const a=op.asignacion_id?(equipmentRows.assignments||[]).find(x=>x.id===op.asignacion_id):null;
    const item={...(a||{}),id:op.asignacion_id||null,necesidad_id:op.necesidad_id,articulo_id:op.articulo_id,talla:op.talla,cantidad:Number(op.cantidad_necesaria||a?.cantidad||1),_op:op};
    if(!byNeed.has(op.necesidad_id))byNeed.set(op.necesidad_id,[]);byNeed.get(op.necesidad_id).push(item);
  });
  return [...byNeed.entries()].map(([needId,items])=>{const need=equipmentNeed(needId);const delivered=items.filter(a=>equipmentOperationalForItem(a)?.estado_operativo==='entregada').length;return {need,items,delivered,total:items.length,state:(delivered===0?'pendiente':delivered<items.length?'parcial':'entregado')}}).sort((a,b)=>equipmentPersonName(a.need?.persona_id).localeCompare(equipmentPersonName(b.need?.persona_id),'es'))
}
function equipmentStockLotStateLabel(x){return x.estado==='valido'?'Válido':x.estado==='no_valido'?'No válido':'Pendiente decidir'}
function equipmentStockOriginLabel(x){const active=dbActiveSeason()?.id;return x.temporada_origen_id===active?'Temporada actual':'Temporada anterior'}
function equipmentStatusBadge(label,cls=''){return `<span class="equipment-status ${esc(cls)}">${esc(label)}</span>`}


let equipmentDeliverySearch='';
let equipmentDeliveryTeam='all';
const equipmentDeliverySelection=new Set();
const equipmentDeliveryDisplacement=new Set();
const equipmentDeliveryExpanded=new Set();
function equipmentDeliveryPersonRows(groups){
  const byPerson=new Map();
  groups.forEach(g=>{const pid=g.need?.persona_id;if(!byPerson.has(pid))byPerson.set(pid,[]);byPerson.get(pid).push(g)});
  return [...byPerson.entries()].map(([personId,packs])=>({personId,packs,team:equipmentAssignmentTeam(packs[0]?.items?.[0])}))
    .sort((a,b)=>equipmentPersonName(a.personId).localeCompare(equipmentPersonName(b.personId),'es'));
}
function equipmentPackOperationalState(g){
  const ops=g.items.map(a=>equipmentOperationalForItem(a)).filter(Boolean);
  const delivered=g.items.filter(a=>equipmentDeliveryForAssignment(a.id)||(equipmentOperationalForItem(a)?.estado_operativo==='entregada')).length;
  const prepared=ops.filter(x=>x.estado_operativo==='preparada').length;
  const available=ops.filter(x=>x.estado_operativo==='disponible').length;
  const supplier=ops.filter(x=>x.estado_operativo==='pedido_proveedor').length;
  const debt=Math.max(0,...ops.map(x=>Number(x.saldo_pendiente||0)));
  let key='pending',label=`Pendiente · ${delivered}/${g.items.length}`,cls='pending';
  if(delivered===g.items.length&&g.items.length){key='delivered';label=`Entregado · ${delivered}/${g.items.length}`;cls='complete'}
  else if(delivered>0){key='partial';label=`Parcial · ${delivered}/${g.items.length}`;cls='warning'}
  else if(prepared){key='prepared';label=prepared===g.items.length?`Preparado · ${prepared}/${g.items.length}`:`Preparación parcial · ${prepared}/${g.items.length}`;cls='info'}
  else if(available){key='available';label=`Disponible · ${available}/${g.items.length}`;cls='complete'}
  else if(supplier){key='supplier';label=`Proveedor · ${supplier}/${g.items.length}`;cls='warning'}
  return {key,label,cls,debt,prepared,available,supplier,delivered,total:g.items.length};
}
function equipmentOperationalForAssignment(id){
  const op=(equipmentRows.operational||[]).find(x=>x.asignacion_id===id)||null;
  const delivery=equipmentDeliveryForAssignment(id);
  return delivery?{...(op||{}),asignacion_id:id,situacion_operativa:'entregada',estado_operativo:'entregada',cantidad_entregada:delivery.cantidad||1}:op;
}
function equipmentOperationalForItem(a){return a?._op||equipmentOperationalForAssignment(a?.id)||null}
function equipmentItemKey(a){return a?.id||`d:${a?.necesidad_id||''}:${a?.articulo_id||''}:${a?.talla||''}`}
function equipmentDemandPayload(a){return {necesidad_id:a.necesidad_id,articulo_id:a.articulo_id,talla:a.talla}}

function equipmentOperationalLabel(x){
  const v=x?.estado_operativo||x?.situacion_operativa||'pendiente_compra';
  return v==='entregada'?['Entregada','complete']:v==='preparada'?['Preparada','info']:v==='disponible'?['Disponible','complete']:v==='pedido_proveedor'?['Pedido a proveedor','warning']:['Pendiente de compra','pending'];
}
function equipmentMoney(v){const n=Number(v||0);return `${n.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})} €`}
function equipmentCanSelect(op){return op&&['preparada','disponible'].includes(op.estado_operativo||op.situacion_operativa)}
function equipmentNeedsDisplacement(op){return op&&(op.estado_operativo||op.situacion_operativa)==='pendiente_compra'&&Number(op.stock_fisico||0)>=Number(op.cantidad_necesaria||1)}
async function equipmentPrepareAssignment(id){
  const b=document.querySelector(`[data-eq-prepare="${id}"]`);if(b){b.disabled=true;b.textContent='Preparando…'}
  try{const {error}=await sb.rpc('equipacion_preparar_asignacion_fifo',{p_asignacion:id});if(error)throw error;await loadEquipmentData({tab:'deliveries'})}
  catch(err){showAppMessage(`No se ha podido preparar la prenda: ${err.message||err}`)}
}
// Single, serialized message/confirmation/input modal for the whole application.
// Never fall back to browser-native alert/confirm/prompt.
let appDialogQueue=Promise.resolve();
function showAppConfirm(options={}){
  const task=appDialogQueue.catch(()=>{}).then(()=>showAppConfirmImmediate(options));
  appDialogQueue=task.then(()=>{},()=>{});
  return task;
}
function showAppMessage(message,{title='Mensaje',tone='default',eyebrow='AVISO'}={}){
  return showAppConfirm({eyebrow,title,message:String(message??''),tone,mode:'info',confirmLabel:'Aceptar'});
}
function showAppPrompt(message,{title='Indica el motivo',eyebrow='OBSERVACIONES'}={}){
  return showAppConfirm({eyebrow,title,message,mode:'prompt',confirmLabel:'Continuar'});
}
function showAppConfirmImmediate({eyebrow='CONFIRMACIÓN',title='Confirmar acción',message='',confirmLabel='Aceptar',cancelLabel='Cancelar',tone='default',mode='confirm'}={}){
  const dialog=document.getElementById('appConfirmModal');
  if(!dialog){console.error('Falta el modal de mensajes de la aplicación');return Promise.resolve(mode==='prompt'?null:false);}
  const eyebrowEl=document.getElementById('appConfirmEyebrow'),titleEl=document.getElementById('appConfirmTitle'),messageEl=document.getElementById('appConfirmMessage'),confirmBtn=document.getElementById('appConfirmAccept'),cancelBtn=document.getElementById('appConfirmCancel'),reasonEl=document.getElementById('appConfirmInput');
  eyebrowEl.textContent=eyebrow;titleEl.textContent=title;messageEl.textContent=String(message);
  confirmBtn.textContent=confirmLabel;cancelBtn.textContent=cancelLabel;
  const infoMode=mode==='info',promptMode=mode==='prompt';cancelBtn.hidden=infoMode;
  if(reasonEl){reasonEl.hidden=!promptMode;reasonEl.value='';}
  dialog.dataset.tone=tone;dialog.dataset.mode=mode;
  return new Promise(resolve=>{
    let settled=false;
    const finish=value=>{if(settled)return;settled=true;confirmBtn.removeEventListener('click',onConfirm);cancelBtn.removeEventListener('click',onCancel);dialog.removeEventListener('cancel',onCancel);reasonEl?.removeEventListener('keydown',onKeyDown);if(dialog.open)dialog.close();resolve(value)};
    const onConfirm=()=>{if(promptMode){const reason=reasonEl?.value.trim()||'';if(!reason){reasonEl?.focus();return}finish(reason);}else finish(true)};
    const onCancel=e=>{e?.preventDefault?.();finish(promptMode?null:false)};
    const onKeyDown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();onConfirm()}};
    confirmBtn.addEventListener('click',onConfirm);cancelBtn.addEventListener('click',onCancel);dialog.addEventListener('cancel',onCancel);reasonEl?.addEventListener('keydown',onKeyDown);
    if(dialog.open)dialog.close();dialog.showModal();(promptMode?reasonEl:confirmBtn)?.focus();
  });
}

async function equipmentDeliverSelected(personId){
  const ids=[...equipmentDeliverySelection].filter(id=>{const a=equipmentRows.assignments.find(x=>x.id===id),n=equipmentNeed(a?.necesidad_id);return n?.persona_id===personId});
  if(!ids.length){showAppMessage('Selecciona al menos una prenda para entregar.');return}
  const displaced=ids.filter(id=>equipmentDeliveryDisplacement.has(id));
  const ops=ids.map(equipmentOperationalForAssignment);
  const debt=Math.max(0,...ops.map(x=>Number(x?.saldo_pendiente||0)));
  let msg=`Vas a entregar ${ids.length} prenda${ids.length===1?'':'s'}.`;
  if(displaced.length)msg+=`\n\n${displaced.length===1?'Esta prenda está preparada':'Estas prendas están preparadas'} para otra persona. Si confirmas, ${displaced.length===1?'esa persona':'las personas afectadas'} volverá${displaced.length===1?'':'n'} a Preparación y quedará${displaced.length===1?'':'n'} pendiente${displaced.length===1?'':'s'} hasta disponer de nuevo stock o recibir un nuevo pedido.`;
  if(debt>0)msg+=`\n\nHay ${equipmentMoney(debt)} pendientes de equipación. La entrega no cancela la deuda.`;
  const confirmed=await showAppConfirm({
    eyebrow:'REPARTO DE EQUIPACIONES',
    title:'Confirmar entrega',
    message:msg,
    confirmLabel:'Confirmar entrega',
    cancelLabel:'Cancelar',
    tone:(displaced.length||debt>0)?'warning':'default'
  });
  if(!confirmed)return;
  try{
    const {error}=await sb.rpc('equipacion_entregar_multiple',{p_asignaciones:ids,p_desplazamiento_autorizado:displaced});
    if(error)throw error;
    ids.forEach(id=>{equipmentDeliverySelection.delete(id);equipmentDeliveryDisplacement.delete(id)});
    await loadEquipmentData({tab:'deliveries'});
  }catch(err){showAppMessage(`No se ha podido completar la entrega. No se ha entregado ninguna de las prendas seleccionadas.\n\n${err.message||err}`)}
}
function equipmentDeliveryFilteredGroups(groups){
  const q=equipmentDeliverySearch.trim().toLocaleLowerCase('es');
  return groups.filter(g=>{
    const team=equipmentAssignmentTeam(g.items[0]);
    if(equipmentDeliveryTeam!=='all'&&team!==equipmentDeliveryTeam)return false;
    if(!q)return true;
    const hay=[equipmentPersonName(g.need?.persona_id),team,equipmentPackName(g.need?.pack_id),...g.items.map(a=>equipmentArticleName(a.articulo_id))].join(' ').toLocaleLowerCase('es');
    return hay.includes(q);
  });
}

let equipmentQueueMode='preparation';
const equipmentPreparationSelection=new Set();
function equipmentPackIsFullyPrepared(g){
  return g.items.length>0&&g.items.every(a=>{
    const op=equipmentOperationalForItem(a);
    return !(a.id&&equipmentDeliveryForAssignment(a.id))&&(op?.estado_operativo||op?.situacion_operativa)==='preparada';
  });
}
function equipmentPackIsDelivered(g){return g.items.length>0&&g.items.every(a=>(a.id&&Boolean(equipmentDeliveryForAssignment(a.id)))||(equipmentOperationalForItem(a)?.estado_operativo==='entregada'))}
function equipmentGroupsForQueue(groups,mode){
  return groups.filter(g=>mode==='delivery'?equipmentPackIsFullyPrepared(g):(!equipmentPackIsFullyPrepared(g)&&!equipmentPackIsDelivered(g)));
}
async function equipmentPrepareSelected(personId){
  const items=equipmentDeliveryGroupRows().filter(g=>g.need?.persona_id===personId).flatMap(g=>g.items).filter(a=>equipmentPreparationSelection.has(equipmentItemKey(a))&&equipmentOperationalForItem(a)?.estado_operativo==='disponible');
  if(!items.length)return;
  const confirmed=await showAppConfirm({eyebrow:'PREPARACIÓN DE EQUIPACIONES',title:items.length===1?'Preparar prenda':`Preparar ${items.length} prendas`,message:items.length===1?'Se materializará el match y se reservará esta prenda por FIFO para la persona seleccionada.':'Se materializarán los matches necesarios y se reservarán todas las prendas seleccionadas de forma atómica. Si alguna no puede prepararse, no se preparará ninguna.',confirmLabel:'Confirmar preparación',cancelLabel:'Cancelar'});
  if(!confirmed)return;
  try{const {error}=await sb.rpc('equipacion_preparar_demanda',{p_items:items.map(equipmentDemandPayload)});if(error)throw error;items.forEach(a=>equipmentPreparationSelection.delete(equipmentItemKey(a)));await loadEquipmentData({tab:'deliveries'})}
  catch(err){await showAppConfirm({eyebrow:'PREPARACIÓN DE EQUIPACIONES',title:'No se ha podido preparar',message:`No se ha preparado ninguna de las prendas seleccionadas.\n\n${err.message||err}`,confirmLabel:'Cerrar',cancelLabel:'Cerrar',tone:'warning'})}
}
async function equipmentDirectDeliverDemand(a,{allowDisplacement=false}={}){
  const op=equipmentOperationalForItem(a),debt=Number(op?.saldo_pendiente||0);
  let msg='Se materializará el match y se entregará esta prenda directamente.';
  if(allowDisplacement)msg+='\n\nEl stock físico está comprometido para otra persona. Si confirmas, esa preparación será desplazada y la persona afectada volverá a Preparación hasta disponer de reposición.';
  if(debt>0)msg+=`\n\nHay ${equipmentMoney(debt)} pendientes de equipación. La entrega no cancela la deuda.`;
  const confirmed=await showAppConfirm({eyebrow:'REPARTO DE EQUIPACIONES',title:'Confirmar entrega directa',message:msg,confirmLabel:'Confirmar entrega',cancelLabel:'Cancelar',tone:(allowDisplacement||debt>0)?'warning':'default'});
  if(!confirmed)return;
  try{const {error}=await sb.rpc('equipacion_entregar_demanda',{p_item:equipmentDemandPayload(a),p_permitir_desplazar:allowDisplacement});if(error)throw error;await loadEquipmentData({tab:'deliveries'})}
  catch(err){await showAppConfirm({eyebrow:'REPARTO DE EQUIPACIONES',title:'No se ha podido entregar',message:String(err.message||err),confirmLabel:'Cerrar',cancelLabel:'Cerrar',tone:'warning'})}
}
async function equipmentDirectDeliverAssignment(id,{allowDisplacement=false}={}){
  equipmentDeliverySelection.clear();equipmentDeliveryDisplacement.clear();
  equipmentDeliverySelection.add(id);if(allowDisplacement)equipmentDeliveryDisplacement.add(id);
  const a=equipmentRows.assignments.find(x=>x.id===id),n=a?equipmentNeed(a.necesidad_id):null;
  if(n?.persona_id)await equipmentDeliverSelected(n.persona_id);
}
function equipmentQueueEmpty(mode){return mode==='delivery'?'No hay packs completos preparados y listos para entregar.':'No hay packs pendientes de preparación con los filtros actuales.'}
function renderEquipmentOperations(c,deliveryGroups){
  const mode=equipmentQueueMode;
  const queueGroups=equipmentGroupsForQueue(deliveryGroups,mode);
  const filtered=equipmentDeliveryFilteredGroups(queueGroups);
  const persons=equipmentDeliveryPersonRows(filtered);
  const pageKey=mode==='delivery'?'equipmentDeliveries':'equipmentPreparation';
  const pageRows=pagedRows(pageKey,persons);
  const teams=[...new Set(queueGroups.map(g=>equipmentAssignmentTeam(g.items[0])).filter(x=>x&&x!=='—'))].sort((a,b)=>a.localeCompare(b,'es'));
  c.innerHTML=`<div class="equipment-panel-head"><div><span class="eyebrow dark">Flujo operativo</span><h2>Preparación y entregas</h2><p class="meta">Preparación reúne necesidades aún no listas; Entregas muestra únicamente packs completos físicamente preparados.</p></div></div>
    <nav class="equipment-queue-tabs" aria-label="Flujo de reparto"><button type="button" class="equipment-queue-tab ${mode==='preparation'?'active':''}" data-eq-queue="preparation">Preparación <span>${equipmentGroupsForQueue(deliveryGroups,'preparation').length}</span></button><button type="button" class="equipment-queue-tab ${mode==='delivery'?'active':''}" data-eq-queue="delivery">Entregas <span>${equipmentGroupsForQueue(deliveryGroups,'delivery').length}</span></button></nav>
    <div class="equipment-queue-note ${mode}">${mode==='delivery'?'<strong>Listo para entregar.</strong> Aquí solo aparecen packs completos con todo su stock preparado y comprometido para esa persona.':'<strong>Cola de preparación.</strong> Confirma el match con stock disponible. Los packs parciales permanecen aquí hasta estar completamente preparados.'}</div>
    <div class="equipment-delivery-toolbar"><input id="equipmentDeliverySearch" type="search" placeholder="Buscar jugador, equipo, pack o prenda…" value="${esc(equipmentDeliverySearch)}" /><select id="equipmentDeliveryTeam"><option value="all">Todos los equipos</option>${teams.map(x=>`<option value="${esc(x)}"${equipmentDeliveryTeam===x?' selected':''}>${esc(x)}</option>`).join('')}</select></div>
    <div id="${pageKey}PaginationTop" class="list-pagination top"></div>
    <div class="equipment-delivery-list person-groups">${pageRows.items.map(person=>{
      const personDebt=Math.max(0,...person.packs.flatMap(g=>g.items.map(a=>Number(equipmentOperationalForItem(a)?.saldo_pendiente||0))));
      return `<section class="equipment-person-card"><div class="equipment-person-head"><div><strong>${esc(equipmentPersonName(person.personId))}</strong><span>${esc(person.team||'')}</span></div>${personDebt>0?equipmentStatusBadge(`Deuda ${equipmentMoney(personDebt)}`,'warning'):''}</div><div class="equipment-pack-list">${person.packs.map(g=>{
        const packState=equipmentPackOperationalState(g),key=g.need?.id||`${person.personId}:${g.need?.pack_id}`,expanded=equipmentDeliveryExpanded.has(key),dorsal=equipmentNumberForNeed(g.need)?.dorsal;
        const prepIds=g.items.filter(a=>equipmentOperationalForItem(a)?.estado_operativo==='disponible').map(equipmentItemKey);
        const remainingIds=g.items.filter(a=>!(a.id&&equipmentDeliveryForAssignment(a.id))&&equipmentOperationalForItem(a)?.estado_operativo!=='entregada'&&equipmentOperationalForItem(a)?.estado_operativo!=='preparada').map(equipmentItemKey);
        const fullPackPreparable=mode==='preparation'&&remainingIds.length>0&&remainingIds.every(id=>prepIds.includes(id));
        const deliveryIds=g.items.filter(a=>a.id&&equipmentOperationalForItem(a)?.estado_operativo==='preparada').map(a=>a.id);
        const selectedIds=mode==='preparation'?prepIds.filter(id=>equipmentPreparationSelection.has(id)):deliveryIds.filter(id=>equipmentDeliverySelection.has(id));
        const selectedCount=selectedIds.length;
        const payable=g.items.map(a=>equipmentOperationalForItem(a)).find(x=>x?.cargo_id)?.importe_exigible;
        const checkboxIds=mode==='preparation'?(fullPackPreparable?remainingIds:[]):deliveryIds;
        return `<article class="equipment-pack-card ${expanded?'expanded':''}"><div class="equipment-pack-summary">
          <button class="equipment-pack-toggle" type="button" data-eq-toggle-pack="${esc(key)}" aria-expanded="${expanded?'true':'false'}" aria-label="${expanded?'Contraer':'Desplegar'} ${esc(equipmentPackName(g.need?.pack_id))}">${expanded?'−':'+'}</button>
          <span class="equipment-pack-select">${checkboxIds.length?`<input type="checkbox" data-eq-${mode==='preparation'?'prepare':'select'}-pack="${esc(key)}" data-eq-pack-ids="${checkboxIds.join(',')}" aria-label="${mode==='preparation'?'Preparar':'Seleccionar'} pack ${esc(equipmentPackName(g.need?.pack_id))}" />`:''}</span>
          <span class="equipment-pack-title"><strong>${esc(equipmentPackName(g.need?.pack_id))}</strong>${packState.debt>0?`<small>Deuda pendiente ${equipmentMoney(packState.debt)} · no bloquea la entrega</small>`:payable!=null?'<small>Sin deuda pendiente de equipación</small>':''}</span>
          ${!expanded&&selectedCount?`<span class="equipment-pack-quick-action"><small>${selectedCount} seleccionada${selectedCount===1?'':'s'}</small><button class="primary small" data-eq-${mode==='preparation'?'prepare':'deliver'}-person="${person.personId}" type="button">${mode==='preparation'?'Preparar':'Entregar'}</button></span>`:''}
          <span class="equipment-delivery-state">${equipmentStatusBadge(packState.label,packState.cls)}</span></div>
          ${expanded?`<div class="equipment-pack-detail"><div class="table-wrap compact-table"><table><thead><tr><th></th><th>Prenda</th><th>Talla</th><th>Dorsal</th><th>Situación</th><th>Disponibilidad</th><th>Acción</th></tr></thead><tbody>${g.items.map(a=>{
            const op=equipmentOperationalForItem(a),d=a.id?equipmentDeliveryForAssignment(a.id):null,[label,cls]=equipmentOperationalLabel(op),state=op?.estado_operativo||op?.situacion_operativa,displace=equipmentNeedsDisplacement(op);
            const prepSelectable=mode==='preparation'&&state==='disponible',deliverySelectable=mode==='delivery'&&state==='preparada';
            const itemKey=equipmentItemKey(a),checked=mode==='preparation'?equipmentPreparationSelection.has(itemKey):equipmentDeliverySelection.has(a.id);
            const coverage=d?(d.entregada_at?`Entregada ${fmt(String(d.entregada_at).slice(0,10))}`:'Entregada'):op?`Stock: ${Number(op.cantidad_reservada||0)} preparado · ${Number(op.stock_disponible||op.stock_libre||0)} libre · ${Number(op.pendiente_proveedor||0)} proveedor`:'—';
            let action='—';
            if(mode==='preparation'&&!d){
              if(state==='disponible')action=`<div class="equipment-row-actions"><button class="secondary small" data-eq-prepare="${itemKey}" type="button">Preparar</button><button class="ghost small" data-eq-direct-demand="${itemKey}" type="button">Entregar ahora</button></div>`;
              else if(state==='preparada'&&a.id)action=`<button class="ghost small" data-eq-direct-deliver="${a.id}" type="button">Entregar ahora</button>`;
              else if(displace)action=`<div class="equipment-row-actions vertical"><small class="equipment-soft-warning">Preparada para otra persona</small><button class="ghost small" data-eq-direct-demand-displace="${itemKey}" type="button">Entregar usando stock comprometido</button></div>`;
            }
            return `<tr><td>${d||state==='entregada'?'✓':(prepSelectable||deliverySelectable)?`<input class="equipment-delivery-check" type="checkbox" data-eq-${mode==='preparation'?'prepare-select':'select'}="${mode==='preparation'?itemKey:a.id}" ${checked?'checked':''} aria-label="Seleccionar ${esc(equipmentArticleName(a.articulo_id))}" />`:''}</td><td><strong>${esc(equipmentArticleName(a.articulo_id))}</strong></td><td>${esc(a.talla||'—')}</td><td>${equipmentArticleShowsDorsal(a.articulo_id)&&dorsal!=null?`<span class="equipment-number small">${dorsal}</span>`:'—'}</td><td>${equipmentStatusBadge(label,cls)}${displace&&!d?'<small class="equipment-soft-warning">Stock físico comprometido</small>':''}</td><td>${esc(coverage)}</td><td>${mode==='delivery'?'Lista para entregar':action}</td></tr>`}).join('')}</tbody></table></div>
            <div class="equipment-delivery-actions">${mode==='preparation'?(prepIds.length?`<span>${selectedCount} seleccionada(s)</span><button class="primary small" data-eq-prepare-person="${person.personId}" type="button" ${selectedCount?'':'disabled'}>Preparar seleccionadas</button>`:'<span class="meta">Sin prendas con stock libre para preparar ahora.</span>'):`<span>${selectedCount} seleccionada(s)</span><button class="primary small" data-eq-deliver-person="${person.personId}" type="button" ${selectedCount?'':'disabled'}>Entregar seleccionadas</button>`}</div></div>`:''}
        </article>`}).join('')}</div></section>`}).join('')||`<div class="info-card"><strong>Sin resultados</strong><p>${equipmentQueueEmpty(mode)}</p></div>`}</div><div id="${pageKey}Pagination" class="list-pagination"></div>`;
  renderListPagination(pageKey,pageRows.total,persons.length,renderEquipment);
  $$('[data-eq-queue]').forEach(x=>x.addEventListener('click',()=>{equipmentQueueMode=x.dataset.eqQueue;equipmentDeliverySelection.clear();equipmentPreparationSelection.clear();resetListPage(equipmentQueueMode==='delivery'?'equipmentDeliveries':'equipmentPreparation');renderEquipment()}));
  $('#equipmentDeliverySearch')?.addEventListener('input',e=>{equipmentDeliverySearch=e.target.value;resetListPage(pageKey);equipmentDeliverySelection.clear();equipmentPreparationSelection.clear();renderEquipment()});
  $('#equipmentDeliveryTeam')?.addEventListener('change',e=>{equipmentDeliveryTeam=e.target.value;resetListPage(pageKey);equipmentDeliverySelection.clear();equipmentPreparationSelection.clear();renderEquipment()});
  $$('[data-eq-toggle-pack]').forEach(x=>x.addEventListener('click',()=>{const key=x.dataset.eqTogglePack;equipmentDeliveryExpanded.has(key)?equipmentDeliveryExpanded.delete(key):equipmentDeliveryExpanded.add(key);renderEquipment()}));
  $$('[data-eq-prepare-pack]').forEach(x=>{const ids=(x.dataset.eqPackIds||'').split(',').filter(Boolean),selected=ids.filter(id=>equipmentPreparationSelection.has(id)).length;x.checked=ids.length>0&&selected===ids.length;x.indeterminate=selected>0&&selected<ids.length;x.addEventListener('change',()=>{ids.forEach(id=>x.checked?equipmentPreparationSelection.add(id):equipmentPreparationSelection.delete(id));renderEquipment()})});
  $$('[data-eq-select-pack]').forEach(x=>{const ids=(x.dataset.eqPackIds||'').split(',').filter(Boolean),selected=ids.filter(id=>equipmentDeliverySelection.has(id)).length;x.checked=ids.length>0&&selected===ids.length;x.indeterminate=selected>0&&selected<ids.length;x.addEventListener('change',()=>{ids.forEach(id=>x.checked?equipmentDeliverySelection.add(id):equipmentDeliverySelection.delete(id));renderEquipment()})});
  $$('[data-eq-prepare-select]').forEach(x=>x.addEventListener('change',()=>{x.checked?equipmentPreparationSelection.add(x.dataset.eqPrepareSelect):equipmentPreparationSelection.delete(x.dataset.eqPrepareSelect);renderEquipment()}));
  $$('[data-eq-select]').forEach(x=>x.addEventListener('change',()=>{x.checked?equipmentDeliverySelection.add(x.dataset.eqSelect):equipmentDeliverySelection.delete(x.dataset.eqSelect);renderEquipment()}));
  $$('[data-eq-prepare]').forEach(x=>x.addEventListener('click',e=>{e.stopPropagation();const a=equipmentDeliveryGroupRows().flatMap(g=>g.items).find(y=>equipmentItemKey(y)===x.dataset.eqPrepare),n=a?equipmentNeed(a.necesidad_id):null;equipmentPreparationSelection.clear();if(a)equipmentPreparationSelection.add(equipmentItemKey(a));if(n?.persona_id)equipmentPrepareSelected(n.persona_id)}));
  $$('[data-eq-prepare-person]').forEach(x=>x.addEventListener('click',()=>equipmentPrepareSelected(x.dataset.eqPreparePerson)));
  $$('[data-eq-deliver-person]').forEach(x=>x.addEventListener('click',()=>equipmentDeliverSelected(x.dataset.eqDeliverPerson)));
  $$('[data-eq-direct-demand]').forEach(x=>x.addEventListener('click',()=>{const a=equipmentDeliveryGroupRows().flatMap(g=>g.items).find(y=>equipmentItemKey(y)===x.dataset.eqDirectDemand);if(a)equipmentDirectDeliverDemand(a)}));
  $$('[data-eq-direct-demand-displace]').forEach(x=>x.addEventListener('click',()=>{const a=equipmentDeliveryGroupRows().flatMap(g=>g.items).find(y=>equipmentItemKey(y)===x.dataset.eqDirectDemandDisplace);if(a)equipmentDirectDeliverDemand(a,{allowDisplacement:true})}));
  $$('[data-eq-direct-deliver]').forEach(x=>x.addEventListener('click',()=>equipmentDirectDeliverAssignment(x.dataset.eqDirectDeliver)));
  $$('[data-eq-direct-displace]').forEach(x=>x.addEventListener('click',()=>equipmentDirectDeliverAssignment(x.dataset.eqDirectDisplace,{allowDisplacement:true})));
}


async function equipmentEnsureCatalogs(){
  if(equipmentRows.providers&&equipmentRows.brands&&equipmentRows.providerSeasons)return;
  const season=dbContextSeason()?.id;
  const [pr,br,ps]=await Promise.all([
    sb.from('equipacion_proveedores').select('*').order('nombre'),
    sb.from('marcas').select('*').order('nombre'),
    sb.from('equipacion_proveedor_temporadas').select('*').eq('temporada_id',season).eq('ambito','equipaciones')
  ]);
  const bad=[pr,br,ps].find(x=>x.error);if(bad)throw bad.error;
  equipmentRows.providers=pr.data||[];equipmentRows.brands=br.data||[];equipmentRows.providerSeasons=ps.data||[];
}
async function equipmentEnsureConfiguration(){
  await equipmentEnsureCatalogs();
  if(equipmentRows.allArticles&&equipmentRows.allPacks&&equipmentRows.packArticles&&equipmentRows.sizingSystems&&equipmentRows.sizingValues&&equipmentRows.articleSizes)return;
  const season=dbContextSeason()?.id;
  const [ar,pk,pa,ss,sv,as]=await Promise.all([
    sb.from('equipacion_articulos').select('*').order('nombre').order('codigo'),
    sb.from('equipacion_packs').select('*').eq('temporada_id',season).order('nombre'),
    sb.from('equipacion_pack_articulos').select('*').order('orden'),
    sb.from('equipacion_sistemas_tallaje').select('*').order('orden'),
    sb.from('equipacion_tallaje_valores').select('*').order('orden'),
    sb.from('equipacion_articulo_tallas').select('*')
  ]);
  const bad=[ar,pk,pa,ss,sv,as].find(x=>x.error);if(bad)throw bad.error;
  equipmentRows.allArticles=ar.data||[];equipmentRows.allPacks=pk.data||[];equipmentRows.packArticles=pa.data||[];
  equipmentRows.sizingSystems=ss.data||[];equipmentRows.sizingValues=sv.data||[];equipmentRows.articleSizes=as.data||[];
}
function equipmentResetConfigurationCache(){equipmentRows.providers=null;equipmentRows.brands=null;equipmentRows.providerSeasons=null;equipmentRows.allArticles=null;equipmentRows.allPacks=null;equipmentRows.packArticles=null;equipmentRows.sizingSystems=null;equipmentRows.sizingValues=null;equipmentRows.articleSizes=null}
function equipmentBrandName(id){return equipmentRows.brands?.find(x=>x.id===id)?.nombre||'Sin marca'}
function equipmentProviderName(id){return equipmentRows.providers?.find(x=>x.id===id)?.nombre||'Sin proveedor'}
function equipmentSystemName(id){return equipmentRows.sizingSystems?.find(x=>x.id===id)?.nombre||'—'}
function equipmentArticleLabel(a){if(!a)return 'Artículo';return [a.nombre,equipmentBrandName(a.marca_id),a.modelo,a.codigo].filter(Boolean).join(' · ')}
function equipmentAllowedSizes(article){
  if(!article)return [];
  const values=(equipmentRows.sizingValues||[]).filter(x=>x.sistema_tallaje_id===article.sistema_tallaje_id&&x.activo);
  const specific=(equipmentRows.articleSizes||[]).filter(x=>x.articulo_id===article.id&&x.activa);
  return specific.length?values.filter(v=>specific.some(x=>x.talla_id===v.id)):values;
}
function equipmentSizeOptions(article,selected=''){const vals=equipmentAllowedSizes(article);return vals.map(v=>`<option value="${esc(v.codigo)}" ${v.codigo===selected?'selected':''}>${esc(v.nombre)}</option>`).join('')}
function equipmentDynamicDialog(title,body,{eyebrow='EQUIPACIONES',wide=false}={}){
  const d=document.createElement('dialog');d.className=`account-access-modal equipment-form-modal${wide?' wide':''}`;
  d.innerHTML=`<form method="dialog" class="admin-detail"><div class="modal-head"><div><span class="eyebrow dark">${esc(eyebrow)}</span><h2>${esc(title)}</h2></div><button type="button" class="icon-button eq-dialog-close">✕</button></div>${body}</form>`;
  document.body.appendChild(d);d.querySelector('.eq-dialog-close').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();return d;
}
async function equipmentOpenCatalogs(){
  try{await equipmentEnsureCatalogs()}catch(e){showAppMessage(`No se han podido cargar proveedores y marcas: ${e.message||e}`);return}
  const render=()=>{
    const providers=equipmentRows.providers||[],brands=equipmentRows.brands||[];
    const d=equipmentDynamicDialog('Proveedores y marcas',`<p class="meta">Catálogos históricos del Club. Desactivar conserva pedidos, lotes y trazabilidad.</p><div class="equipment-catalog-grid"><section><div class="section-head"><strong>Proveedores</strong><button type="button" class="primary small" id="eqAddProvider">+ Proveedor</button></div><div class="equipment-catalog-list">${providers.map(x=>`<button type="button" class="equipment-catalog-row" data-provider="${x.id}"><span><strong>${esc(x.nombre)}</strong><small>${esc(x.contacto||x.email||x.telefono||'Sin contacto')}</small></span>${equipmentStatusBadge(x.activo?'Activo':'Inactivo',x.activo?'complete':'muted')}</button>`).join('')||'<p class="meta">Sin proveedores.</p>'}</div></section><section><div class="section-head"><strong>Marcas</strong><button type="button" class="primary small" id="eqAddBrand">+ Marca</button></div><div class="equipment-catalog-list">${brands.map(x=>`<button type="button" class="equipment-catalog-row" data-brand="${x.id}"><span><strong>${esc(x.nombre)}</strong><small>${esc(x.observaciones||'')}</small></span>${equipmentStatusBadge(x.activo?'Activa':'Inactiva',x.activo?'complete':'muted')}</button>`).join('')||'<p class="meta">Sin marcas.</p>'}</div></section></div>`,{wide:true});
    const reopen=async()=>{d.close();equipmentResetConfigurationCache();await equipmentEnsureCatalogs();render()};
    d.querySelector('#eqAddProvider').onclick=()=>equipmentEditProvider(null,reopen,d);d.querySelector('#eqAddBrand').onclick=()=>equipmentEditBrand(null,reopen,d);
    d.querySelectorAll('[data-provider]').forEach(b=>b.onclick=()=>equipmentEditProvider(providers.find(x=>x.id===b.dataset.provider),reopen,d));
    d.querySelectorAll('[data-brand]').forEach(b=>b.onclick=()=>equipmentEditBrand(brands.find(x=>x.id===b.dataset.brand),reopen,d));
  };render();
}
function equipmentEditProvider(row,reopen,parent){
  const d=equipmentDynamicDialog(row?'Editar proveedor':'Nuevo proveedor',`<div class="form-grid"><label>Nombre<input name="nombre" required value="${esc(row?.nombre||'')}"></label><label>Nombre fiscal<input name="nombre_fiscal" value="${esc(row?.nombre_fiscal||'')}"></label><label>NIF<input name="nif" value="${esc(row?.nif||'')}"></label><label>Contacto<input name="contacto" value="${esc(row?.contacto||'')}"></label><label>Email<input name="email" type="email" value="${esc(row?.email||'')}"></label><label>Teléfono<input name="telefono" value="${esc(row?.telefono||'')}"></label><label>Web<input name="url" value="${esc(row?.url||'')}"></label><label>Estado<select name="activo"><option value="true">Activo</option><option value="false">Inactivo</option></select></label><label>Temporada actual<select name="season_enabled"><option value="true">Habilitado</option><option value="false">No habilitado</option></select></label><label>Proveedor principal<select name="principal"><option value="false">No</option><option value="true">Sí</option></select></label></div><label>Observaciones<textarea name="observaciones" rows="3">${esc(row?.observaciones||'')}</textarea></label><div class="modal-actions"><button type="button" class="secondary cancel">Cancelar</button><button class="primary" type="submit">Guardar</button></div>`);
  const rel=equipmentRows.providerSeasons?.find(x=>x.proveedor_id===row?.id);d.querySelector('[name=activo]').value=String(row?.activo??true);d.querySelector('[name=season_enabled]').value=String(rel?.activo??true);d.querySelector('[name=principal]').value=String(rel?.principal??false);d.querySelector('.cancel').onclick=()=>d.close();d.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget, payload={nombre:f.nombre.value.trim(),nombre_fiscal:f.nombre_fiscal.value.trim()||null,nif:f.nif.value.trim()||null,contacto:f.contacto.value.trim()||null,email:f.email.value.trim()||null,telefono:f.telefono.value.trim()||null,url:f.url.value.trim()||null,activo:f.activo.value==='true',observaciones:f.observaciones.value.trim()||null};let providerId=row?.id;let q=row?sb.from('equipacion_proveedores').update(payload).eq('id',row.id).select('id').single():sb.from('equipacion_proveedores').insert(payload).select('id').single();const {data,error}=await q;if(error){showAppMessage(error.message);return}providerId=providerId||data?.id;const season=dbContextSeason()?.id;if(f.principal.value==='true'){const clear=await sb.from('equipacion_proveedor_temporadas').update({principal:false}).eq('temporada_id',season).eq('ambito','equipaciones').neq('proveedor_id',providerId);if(clear.error){showAppMessage(clear.error.message);return}}const {error:relError}=await sb.from('equipacion_proveedor_temporadas').upsert({proveedor_id:providerId,temporada_id:season,ambito:'equipaciones',activo:f.season_enabled.value==='true',principal:f.principal.value==='true'},{onConflict:'proveedor_id,temporada_id,ambito'});if(relError){showAppMessage(relError.message);return}d.close();parent?.close();await reopen()};
}
function equipmentEditBrand(row,reopen,parent){
  const d=equipmentDynamicDialog(row?'Editar marca':'Nueva marca',`<div class="form-grid"><label>Nombre<input name="nombre" required value="${esc(row?.nombre||'')}"></label><label>Estado<select name="activo"><option value="true">Activa</option><option value="false">Inactiva</option></select></label></div><label>Observaciones<textarea name="observaciones" rows="3">${esc(row?.observaciones||'')}</textarea></label><div class="modal-actions"><button type="button" class="secondary cancel">Cancelar</button><button class="primary" type="submit">Guardar</button></div>`);
  d.querySelector('[name=activo]').value=String(row?.activo??true);d.querySelector('.cancel').onclick=()=>d.close();d.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,payload={nombre:f.nombre.value.trim(),activo:f.activo.value==='true',observaciones:f.observaciones.value.trim()||null};const q=row?sb.from('marcas').update(payload).eq('id',row.id):sb.from('marcas').insert(payload);const {error}=await q;if(error){showAppMessage(error.message);return}d.close();parent?.close();await reopen()};
}
function equipmentConfigNav(active){return `<div class="equipment-config-nav">${[['articles','Artículos'],['packs','Packs'],['providers','Proveedores'],['brands','Marcas'],['sizes','Tallajes']].map(([k,l])=>`<button type="button" class="secondary small ${active===k?'active':''}" data-eq-config="${k}">${l}</button>`).join('')}</div>`}
let equipmentConfigSection='articles';
async function equipmentRenderConfiguration(c){
  try{await equipmentEnsureConfiguration()}catch(e){c.innerHTML=`<div class="equipment-load-state error"><strong>No se ha podido cargar Configuración</strong><p>${esc(e.message||e)}</p></div>`;return}
  const articles=equipmentRows.allArticles||[],packs=equipmentRows.allPacks||[],brands=equipmentRows.brands||[],providers=equipmentRows.providers||[];
  let body='';
  if(equipmentConfigSection==='articles') body=`<div class="section-head"><div><strong>Referencias de artículo</strong><div class="meta">Una referencia física puede reutilizarse en varias temporadas. Si cambia modelo/marca, crea otra referencia y conserva la anterior.</div></div><button class="primary small" id="eqAddArticle">+ Artículo</button></div><div class="table-wrap"><table><thead><tr><th>Artículo</th><th>Código</th><th>Marca</th><th>Modelo / colección</th><th>Ref. fabricante</th><th>Tallaje</th><th>Estado</th></tr></thead><tbody>${articles.map(a=>`<tr class="equipment-config-row" data-eq-article="${a.id}"><td><strong>${esc(a.nombre)}</strong>${a.personalizable_dorsal?'<small>Dorsal personalizable</small>':''}</td><td>${esc(a.codigo)}</td><td>${esc(equipmentBrandName(a.marca_id))}</td><td>${esc(a.modelo||'—')}</td><td>${esc(a.referencia_fabricante||'—')}</td><td>${esc(equipmentSystemName(a.sistema_tallaje_id))}</td><td>${equipmentStatusBadge(a.activo?'Activo':'Inactivo',a.activo?'complete':'muted')}</td></tr>`).join('')||'<tr><td colspan="7">Sin artículos.</td></tr>'}</tbody></table></div>`;
  if(equipmentConfigSection==='packs') body=`<div class="section-head"><div><strong>Packs de ${esc(dbContextSeason()?.name||'temporada')}</strong><div class="meta">La composición pertenece a la temporada. Puede reutilizar referencias de artículos de temporadas anteriores.</div></div><button class="primary small" id="eqAddPack">+ Pack</button></div><div class="equipment-config-cards">${packs.map(p=>{const rows=(equipmentRows.packArticles||[]).filter(x=>x.pack_id===p.id).sort((a,b)=>a.orden-b.orden);return `<button type="button" class="equipment-config-card" data-eq-pack="${p.id}"><span><strong>${esc(p.nombre)}</strong><small>${esc(p.codigo)} · ${esc(p.destinatario)} · ${esc(p.modalidad)}</small><small>${rows.length?rows.map(x=>`${x.cantidad}× ${esc(equipmentArticleLabel(articles.find(a=>a.id===x.articulo_id)))}`).join(' · '):'Sin composición'}</small></span>${equipmentStatusBadge(p.activo?'Activo':'Inactivo',p.activo?'complete':'muted')}</button>`}).join('')||'<p class="meta">Sin packs en esta temporada.</p>'}</div>`;
  if(equipmentConfigSection==='providers') body=`<div class="section-head"><div><strong>Proveedores</strong><div class="meta">Pueden conservarse inactivos para histórico y habilitarse por temporada.</div></div><button class="primary small" id="eqAddProviderConfig">+ Proveedor</button></div><div class="equipment-catalog-list">${providers.map(x=>{const rel=equipmentRows.providerSeasons?.find(r=>r.proveedor_id===x.id);return `<button type="button" class="equipment-catalog-row" data-provider="${x.id}"><span><strong>${esc(x.nombre)}</strong><small>${rel?.activo?'Habilitado esta temporada':'No habilitado'}${rel?.principal?' · Principal':''}</small></span>${equipmentStatusBadge(x.activo?'Activo':'Inactivo',x.activo?'complete':'muted')}</button>`}).join('')||'<p class="meta">Sin proveedores.</p>'}</div>`;
  if(equipmentConfigSection==='brands') body=`<div class="section-head"><div><strong>Marcas</strong><div class="meta">La marca pertenece a la referencia física del artículo, no al pack.</div></div><button class="primary small" id="eqAddBrandConfig">+ Marca</button></div><div class="equipment-catalog-list">${brands.map(x=>`<button type="button" class="equipment-catalog-row" data-brand="${x.id}"><span><strong>${esc(x.nombre)}</strong><small>${esc(x.observaciones||'')}</small></span>${equipmentStatusBadge(x.activo?'Activa':'Inactiva',x.activo?'complete':'muted')}</button>`).join('')||'<p class="meta">Sin marcas.</p>'}</div>`;
  if(equipmentConfigSection==='sizes') body=`<div class="section-head"><div><strong>Sistemas de tallaje</strong><div class="meta">Catálogo transversal. Ropa, balones y artículos sin talla pueden usar escalas distintas.</div></div><button class="primary small" id="eqAddSizingSystem">+ Sistema</button></div><div class="equipment-config-cards">${(equipmentRows.sizingSystems||[]).map(sys=>`<button type="button" class="equipment-config-card" data-eq-system="${sys.id}"><span><strong>${esc(sys.nombre)}</strong><small>${esc(sys.codigo)}</small><small>${(equipmentRows.sizingValues||[]).filter(v=>v.sistema_tallaje_id===sys.id&&v.activo).map(v=>esc(v.nombre)).join(' · ')||'Sin valores'}</small></span>${equipmentStatusBadge(sys.activo?'Activo':'Inactivo',sys.activo?'complete':'muted')}</button>`).join('')}</div>`;
  c.innerHTML=`<div class="equipment-panel-head"><div><span class="eyebrow dark">Modelo de equipaciones</span><h2>Configuración</h2><p class="meta">Define primero artículos y packs; Pedidos consume esta configuración y no inventa la composición.</p></div></div>${equipmentConfigNav(equipmentConfigSection)}<div class="equipment-config-body">${body}</div>`;
  c.querySelectorAll('[data-eq-config]').forEach(b=>b.onclick=()=>{equipmentConfigSection=b.dataset.eqConfig;equipmentRenderConfiguration(c)});
  c.querySelector('#eqAddArticle')?.addEventListener('click',()=>equipmentEditArticle(null));c.querySelectorAll('[data-eq-article]').forEach(r=>r.onclick=()=>equipmentEditArticle(articles.find(a=>a.id===r.dataset.eqArticle)));
  c.querySelector('#eqAddPack')?.addEventListener('click',()=>equipmentEditPack(null));c.querySelectorAll('[data-eq-pack]').forEach(r=>r.onclick=()=>equipmentEditPack(packs.find(p=>p.id===r.dataset.eqPack)));
  const refresh=async()=>{equipmentResetConfigurationCache();await equipmentRenderConfiguration(c)};
  c.querySelector('#eqAddProviderConfig')?.addEventListener('click',()=>equipmentEditProvider(null,refresh,null));c.querySelectorAll('[data-provider]').forEach(r=>r.onclick=()=>equipmentEditProvider(providers.find(x=>x.id===r.dataset.provider),refresh,null));
  c.querySelector('#eqAddBrandConfig')?.addEventListener('click',()=>equipmentEditBrand(null,refresh,null));c.querySelectorAll('[data-brand]').forEach(r=>r.onclick=()=>equipmentEditBrand(brands.find(x=>x.id===r.dataset.brand),refresh,null));
  c.querySelector('#eqAddSizingSystem')?.addEventListener('click',()=>equipmentEditSizingSystem(null));c.querySelectorAll('[data-eq-system]').forEach(r=>r.onclick=()=>equipmentEditSizingSystem((equipmentRows.sizingSystems||[]).find(x=>x.id===r.dataset.eqSystem)));
}
async function equipmentEditArticle(row){
  await equipmentEnsureConfiguration();const brands=equipmentRows.brands||[],systems=(equipmentRows.sizingSystems||[]).filter(x=>x.activo||x.id===row?.sistema_tallaje_id);
  const d=equipmentDynamicDialog(row?'Editar artículo':'Nuevo artículo',`<p class="meta">El artículo representa una referencia física/comercial. Si cambia de marca o modelo de forma relevante, crea una nueva referencia.</p><div class="form-grid"><label>Nombre<input name="nombre" required value="${esc(row?.nombre||'')}"></label><label>Código interno<input name="codigo" required value="${esc(row?.codigo||'')}"></label><label>Marca<select name="marca"><option value="">Sin marca</option>${brands.map(x=>`<option value="${x.id}">${esc(x.nombre)}${x.activo?'':' · inactiva'}</option>`).join('')}</select></label><label>Modelo / colección<input name="modelo" value="${esc(row?.modelo||'')}"></label><label>Referencia fabricante (opcional)<input name="referencia" value="${esc(row?.referencia_fabricante||'')}"></label><label>Sistema de tallaje<select name="sistema">${systems.map(x=>`<option value="${x.id}">${esc(x.nombre)}</option>`).join('')}</select></label><label>Ámbito<select name="ambito"><option value="jugador">Jugador</option><option value="entrenador">Entrenador</option><option value="ambos">Ambos</option></select></label><label>Variante<select name="variante"><option value="general">General</option><option value="campo">Campo</option><option value="portero">Portero</option></select></label><label>Dorsal<select name="dorsal"><option value="false">No</option><option value="true">Sí, personalizable</option></select></label><label>Estado<select name="activo"><option value="true">Activo</option><option value="false">Inactivo</option></select></label></div><div id="eqArticleSizes"></div><div class="modal-actions"><button type="button" class="secondary cancel">Cancelar</button><button class="primary" type="submit">Guardar</button></div>`,{wide:true});
  d.querySelector('[name=marca]').value=row?.marca_id||'';d.querySelector('[name=sistema]').value=row?.sistema_tallaje_id||systems[0]?.id||'';d.querySelector('[name=ambito]').value=row?.ambito||'ambos';d.querySelector('[name=variante]').value=row?.variante||'general';d.querySelector('[name=dorsal]').value=String(row?.personalizable_dorsal??false);d.querySelector('[name=activo]').value=String(row?.activo??true);
  const drawSizes=()=>{const sid=d.querySelector('[name=sistema]').value,vals=(equipmentRows.sizingValues||[]).filter(v=>v.sistema_tallaje_id===sid&&v.activo),specific=(row&&sid===row.sistema_tallaje_id)?(equipmentRows.articleSizes||[]).filter(x=>x.articulo_id===row.id&&x.activa):[],restricted=specific.length>0;d.querySelector('#eqArticleSizes').innerHTML=`<div class="equipment-size-config"><label class="check-row"><input type="checkbox" id="eqRestrictSizes" ${restricted?'checked':''}> Restringir tallas disponibles para esta referencia</label><div id="eqSizeChecks" class="equipment-size-checks ${restricted?'':'hidden'}">${vals.map(v=>`<label><input type="checkbox" value="${v.id}" ${specific.some(x=>x.talla_id===v.id)?'checked':''}> ${esc(v.nombre)}</label>`).join('')}</div><p class="meta">Sin restricción, el artículo admite todos los valores activos del sistema.</p></div>`;d.querySelector('#eqRestrictSizes').onchange=e=>d.querySelector('#eqSizeChecks').classList.toggle('hidden',!e.target.checked)};drawSizes();d.querySelector('[name=sistema]').onchange=drawSizes;d.querySelector('.cancel').onclick=()=>d.close();
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,payload={nombre:f.nombre.value.trim(),codigo:f.codigo.value.trim(),tipo_prenda:row?.tipo_prenda||'articulo',ambito:f.ambito.value,variante:f.variante.value,activo:f.activo.value==='true',personalizable_dorsal:f.dorsal.value==='true',marca_id:f.marca.value||null,modelo:f.modelo.value.trim()||null,referencia_fabricante:f.referencia.value.trim()||null,sistema_tallaje_id:f.sistema.value};let id=row?.id;const q=row?sb.from('equipacion_articulos').update(payload).eq('id',row.id).select('id').single():sb.from('equipacion_articulos').insert(payload).select('id').single();const {data,error}=await q;if(error){showAppMessage(error.message);return}id=id||data.id;const del=await sb.from('equipacion_articulo_tallas').delete().eq('articulo_id',id);if(del.error){showAppMessage(del.error.message);return}if(d.querySelector('#eqRestrictSizes')?.checked){const ids=[...d.querySelectorAll('#eqSizeChecks input:checked')].map(x=>x.value);if(!ids.length){showAppMessage('Selecciona al menos una talla o desactiva la restricción.');return}const ins=await sb.from('equipacion_articulo_tallas').insert(ids.map(talla_id=>({articulo_id:id,talla_id,activa:true})));if(ins.error){showAppMessage(ins.error.message);return}}d.close();equipmentResetConfigurationCache();await loadEquipmentData({tab:'config'})};
}
async function equipmentEditPack(row){
  await equipmentEnsureConfiguration();const articles=(equipmentRows.allArticles||[]).filter(a=>a.activo),providers=equipmentRows.providers||[];let composition=row?(equipmentRows.packArticles||[]).filter(x=>x.pack_id===row.id).sort((a,b)=>a.orden-b.orden).map(x=>({...x})):[];
  const d=equipmentDynamicDialog(row?'Editar pack':'Nuevo pack',`<div class="form-grid"><label>Nombre<input name="nombre" required value="${esc(row?.nombre||'')}"></label><label>Código<input name="codigo" required value="${esc(row?.codigo||'')}"></label><label>Destinatario<select name="destinatario"><option value="jugador">Jugador</option><option value="entrenador">Entrenador</option></select></label><label>Modalidad<select name="modalidad"><option value="entrenamiento">Entrenamiento</option><option value="partido_campo">Partido campo</option><option value="partido_portero">Partido portero</option><option value="tecnico">Técnico</option><option value="otro">Otro</option></select></label><label>Precio<input name="precio" type="number" min="0" step="0.01" value="${row?.precio??0}"></label><label>Proveedor recomendado<select name="proveedor"><option value="">Sin proveedor</option>${providers.map(x=>`<option value="${x.id}">${esc(x.nombre)}${x.activo?'':' · inactivo'}</option>`).join('')}</select></label><label>Estado<select name="activo"><option value="true">Activo</option><option value="false">Inactivo</option></select></label></div><div class="section-head"><div><strong>Composición</strong><div class="meta">Selecciona referencias de artículo existentes. La misma referencia puede reutilizarse en packs de varias temporadas.</div></div><button type="button" class="secondary small" id="eqAddPackArticle">+ Artículo</button></div><div id="eqPackComposition"></div><div class="modal-actions"><button type="button" class="secondary cancel">Cancelar</button><button type="submit" class="primary">Guardar pack</button></div>`,{wide:true});
  d.querySelector('[name=destinatario]').value=row?.destinatario||'jugador';d.querySelector('[name=modalidad]').value=row?.modalidad||'entrenamiento';d.querySelector('[name=proveedor]').value=row?.proveedor_id||'';d.querySelector('[name=activo]').value=String(row?.activo??true);d.querySelector('.cancel').onclick=()=>d.close();
  const draw=()=>{d.querySelector('#eqPackComposition').innerHTML=`<div class="table-wrap"><table><thead><tr><th>Artículo</th><th>Cantidad</th><th>Obligatorio</th><th>Orden</th><th></th></tr></thead><tbody>${composition.map((x,i)=>`<tr><td>${esc(equipmentArticleLabel(articles.find(a=>a.id===x.articulo_id)))}</td><td><input data-pack-qty="${i}" type="number" min="1" value="${x.cantidad||1}"></td><td><input data-pack-required="${i}" type="checkbox" ${x.obligatorio!==false?'checked':''}></td><td><input data-pack-order="${i}" type="number" value="${x.orden||100}"></td><td><button type="button" class="icon-button" data-pack-remove="${i}">✕</button></td></tr>`).join('')||'<tr><td colspan="5">Pack sin artículos.</td></tr>'}</tbody></table></div>`;d.querySelectorAll('[data-pack-qty]').forEach(x=>x.onchange=()=>composition[+x.dataset.packQty].cantidad=+x.value);d.querySelectorAll('[data-pack-required]').forEach(x=>x.onchange=()=>composition[+x.dataset.packRequired].obligatorio=x.checked);d.querySelectorAll('[data-pack-order]').forEach(x=>x.onchange=()=>composition[+x.dataset.packOrder].orden=+x.value);d.querySelectorAll('[data-pack-remove]').forEach(x=>x.onclick=()=>{composition.splice(+x.dataset.packRemove,1);draw()})};draw();
  d.querySelector('#eqAddPackArticle').onclick=()=>{const available=articles.filter(a=>!composition.some(x=>x.articulo_id===a.id));if(!available.length){showAppMessage('No hay más artículos activos disponibles.');return}const a=equipmentDynamicDialog('Añadir artículo al pack',`<label>Artículo<select name="articulo">${available.map(x=>`<option value="${x.id}">${esc(equipmentArticleLabel(x))}</option>`).join('')}</select></label><div class="form-grid"><label>Cantidad<input name="cantidad" type="number" min="1" value="1"></label><label>Obligatorio<select name="obligatorio"><option value="true">Sí</option><option value="false">No</option></select></label></div><div class="modal-actions"><button type="button" class="secondary cancel">Cancelar</button><button class="primary" type="submit">Añadir</button></div>`);a.querySelector('.cancel').onclick=()=>a.close();a.querySelector('form').onsubmit=e=>{e.preventDefault();composition.push({articulo_id:e.currentTarget.articulo.value,cantidad:+e.currentTarget.cantidad.value,obligatorio:e.currentTarget.obligatorio.value==='true',orden:(composition.length+1)*10});a.close();draw()}};
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,payload={temporada_id:dbContextSeason().id,nombre:f.nombre.value.trim(),codigo:f.codigo.value.trim(),destinatario:f.destinatario.value,modalidad:f.modalidad.value,precio:Number(f.precio.value||0),proveedor_id:f.proveedor.value||null,activo:f.activo.value==='true'};let id=row?.id;const q=row?sb.from('equipacion_packs').update(payload).eq('id',row.id).select('id').single():sb.from('equipacion_packs').insert(payload).select('id').single();const {data,error}=await q;if(error){showAppMessage(error.message);return}id=id||data.id;const del=await sb.from('equipacion_pack_articulos').delete().eq('pack_id',id);if(del.error){showAppMessage(del.error.message);return}if(composition.length){const ins=await sb.from('equipacion_pack_articulos').insert(composition.map(x=>({pack_id:id,articulo_id:x.articulo_id,cantidad:Number(x.cantidad||1),obligatorio:x.obligatorio!==false,orden:Number(x.orden||100)})));if(ins.error){showAppMessage(ins.error.message);return}}d.close();equipmentResetConfigurationCache();await loadEquipmentData({tab:'config'})};
}
async function equipmentEditSizingSystem(row){
  await equipmentEnsureConfiguration();let values=row?(equipmentRows.sizingValues||[]).filter(x=>x.sistema_tallaje_id===row.id).sort((a,b)=>a.orden-b.orden).map(x=>({...x})):[];
  const d=equipmentDynamicDialog(row?'Editar tallaje':'Nuevo sistema de tallaje',`<div class="form-grid"><label>Nombre<input name="nombre" required value="${esc(row?.nombre||'')}"></label><label>Código<input name="codigo" required value="${esc(row?.codigo||'')}"></label><label>Orden<input name="orden" type="number" value="${row?.orden??100}"></label><label>Estado<select name="activo"><option value="true">Activo</option><option value="false">Inactivo</option></select></label></div><div class="section-head"><strong>Valores</strong><button type="button" class="secondary small" id="eqAddSizeValue">+ Valor</button></div><div id="eqSizingValues"></div><div class="modal-actions"><button type="button" class="secondary cancel">Cancelar</button><button type="submit" class="primary">Guardar</button></div>`,{wide:true});d.querySelector('[name=activo]').value=String(row?.activo??true);d.querySelector('.cancel').onclick=()=>d.close();
  const draw=()=>{d.querySelector('#eqSizingValues').innerHTML=values.map((v,i)=>`<div class="equipment-size-value"><input data-sv-code="${i}" placeholder="Código" value="${esc(v.codigo||'')}"><input data-sv-name="${i}" placeholder="Nombre" value="${esc(v.nombre||'')}"><input data-sv-order="${i}" type="number" value="${v.orden??100}"><label><input data-sv-active="${i}" type="checkbox" ${v.activo!==false?'checked':''}> Activo</label>${v.id?'':'<button type="button" class="icon-button" data-sv-remove="'+i+'">✕</button>'}</div>`).join('')||'<p class="meta">Sin valores.</p>';d.querySelectorAll('[data-sv-code]').forEach(x=>x.oninput=()=>values[+x.dataset.svCode].codigo=x.value);d.querySelectorAll('[data-sv-name]').forEach(x=>x.oninput=()=>values[+x.dataset.svName].nombre=x.value);d.querySelectorAll('[data-sv-order]').forEach(x=>x.oninput=()=>values[+x.dataset.svOrder].orden=+x.value);d.querySelectorAll('[data-sv-active]').forEach(x=>x.onchange=()=>values[+x.dataset.svActive].activo=x.checked);d.querySelectorAll('[data-sv-remove]').forEach(x=>x.onclick=()=>{values.splice(+x.dataset.svRemove,1);draw()})};draw();d.querySelector('#eqAddSizeValue').onclick=()=>{values.push({codigo:'',nombre:'',orden:(values.length+1)*10,activo:true});draw()};
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;if(values.some(v=>!String(v.codigo||'').trim()||!String(v.nombre||'').trim())){showAppMessage('Completa código y nombre de todos los valores.');return}let id=row?.id;const payload={nombre:f.nombre.value.trim(),codigo:f.codigo.value.trim(),orden:Number(f.orden.value||100),activo:f.activo.value==='true'};const q=row?sb.from('equipacion_sistemas_tallaje').update(payload).eq('id',row.id).select('id').single():sb.from('equipacion_sistemas_tallaje').insert(payload).select('id').single();const {data,error}=await q;if(error){showAppMessage(error.message);return}id=id||data.id;for(const v of values){const vp={sistema_tallaje_id:id,codigo:String(v.codigo).trim(),nombre:String(v.nombre).trim(),orden:Number(v.orden||100),activo:v.activo!==false};const r=v.id?await sb.from('equipacion_tallaje_valores').update(vp).eq('id',v.id):await sb.from('equipacion_tallaje_valores').insert(vp);if(r.error){showAppMessage(r.error.message);return}}d.close();equipmentResetConfigurationCache();await loadEquipmentData({tab:'config'})};
}
async function equipmentOpenExistingStock(){
  try{await equipmentEnsureConfiguration()}catch(e){showAppMessage(e.message);return}
  const seasons=dbSeasons,articles=(equipmentRows.allArticles||[]).filter(a=>a.activo),providers=equipmentRows.providers||[],brands=equipmentRows.brands||[],ctx=dbContextSeason();
  const d=equipmentDynamicDialog('Registrar stock existente',`<p class="meta">Alta trazable de material que ya pertenece al Club. La talla se limita al sistema configurado para la referencia.</p><div class="form-grid"><label>Artículo<select name="articulo" required>${articles.map(a=>`<option value="${a.id}">${esc(equipmentArticleLabel(a))}</option>`).join('')}</select></label><label>Talla<select name="talla"></select></label><label>Cantidad<input name="cantidad" type="number" min="1" value="1" required></label><label>Marca<select name="marca"><option value="">Usar marca del artículo / desconocida</option>${brands.map(x=>`<option value="${x.id}">${esc(x.nombre)}${x.activo?'':' · inactiva'}</option>`).join('')}</select></label><label>Proveedor<select name="proveedor"><option value="">Desconocido / sin informar</option>${providers.map(x=>`<option value="${x.id}">${esc(x.nombre)}${x.activo?'':' · inactivo'}</option>`).join('')}</select></label><label>Temporada de origen<select name="origen">${seasons.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label><label>Vigencia en ${esc(ctx?.name||'temporada')}<select name="vigencia"><option value="valido">Válido</option><option value="no_valido">No válido</option><option value="pendiente">Pendiente de decidir</option></select></label><label>Referencia<input name="referencia"></label></div><label>Observaciones<textarea name="observaciones" rows="3"></textarea></label><div class="modal-actions"><button type="button" class="secondary cancel">Cancelar</button><button type="submit" class="primary">Registrar stock</button></div>`);
  const sync=()=>{const a=articles.find(x=>x.id===d.querySelector('[name=articulo]').value);d.querySelector('[name=talla]').innerHTML=equipmentSizeOptions(a);d.querySelector('[name=marca]').value=a?.marca_id||''};sync();d.querySelector('[name=articulo]').onchange=sync;d.querySelector('[name=origen]').value=ctx?.id||'';d.querySelector('.cancel').onclick=()=>d.close();d.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;const {error}=await sb.rpc('equipacion_registrar_stock_existente',{p_articulo_id:f.articulo.value,p_talla:f.talla.value,p_cantidad:Number(f.cantidad.value),p_temporada_origen_id:f.origen.value,p_temporada_vigencia_id:ctx.id,p_proveedor_id:f.proveedor.value||null,p_marca_id:f.marca.value||null,p_vigencia:f.vigencia.value,p_referencia:f.referencia.value.trim()||null,p_observaciones:f.observaciones.value.trim()||null});if(error){showAppMessage(error.message);return}d.close();await loadEquipmentData({tab:'stock'})};
}
function equipmentSuggestedOrderLines(){
  const configured=new Set((equipmentRows.packArticles||[]).filter(x=>(equipmentRows.allPacks||equipmentRows.packs).some(p=>p.id===x.pack_id&&p.activo)).map(x=>x.articulo_id));
  const out=[];const personalized=new Set(equipmentRows.articles.filter(a=>a.personalizable_dorsal&&configured.has(a.id)).map(a=>a.id));
  equipmentRows.purchase.filter(x=>Number(x.falta_comprar||0)>0&&configured.has(x.articulo_id)&&!personalized.has(x.articulo_id)).forEach(x=>out.push({articulo_id:x.articulo_id,talla:x.talla,cantidad:Number(x.falta_comprar),origen:'sugerida'}));
  equipmentRows.operational.filter(x=>personalized.has(x.articulo_id)&&x.estado_operativo==='pendiente_compra').forEach(op=>{const n=equipmentNeed(op.necesidad_id),d=equipmentRows.numbers.find(x=>x.jugador_id===n?.jugador_id);if(n?.jugador_id&&d?.dorsal)out.push({articulo_id:op.articulo_id,talla:op.talla,cantidad:1,jugador_id:n.jugador_id,dorsal:d.dorsal,origen:'sugerida'})});
  return out;
}
async function equipmentOpenOrderEditor(order=null){
  try{await equipmentEnsureConfiguration()}catch(e){showAppMessage(e.message);return}
  const season=dbContextSeason()?.id;let lines=[];
  if(order){const r=await sb.from('equipacion_pedido_lineas').select('*').eq('pedido_id',order.id);if(r.error){showAppMessage(r.error.message);return}lines=(r.data||[]).map(x=>({articulo_id:x.articulo_id,talla:x.talla,cantidad:x.cantidad_pedida,precio_unitario:x.precio_unitario,jugador_id:x.jugador_id,dorsal:x.dorsal,origen:x.origen||'manual'}))}else lines=equipmentSuggestedOrderLines();
  equipmentOrderDraftLines=lines;const enabledIds=new Set((equipmentRows.providerSeasons||[]).filter(x=>x.activo).map(x=>x.proveedor_id));const activeProviders=(equipmentRows.providers||[]).filter(x=>x.activo&&enabledIds.has(x.id));if(!activeProviders.length){showAppMessage('Da de alta y habilita para esta temporada al menos un proveedor antes de crear un pedido.');return}
  const d=equipmentDynamicDialog(order?'Editar pedido borrador':'Nuevo pedido',`<div class="form-grid"><label>Proveedor<select name="proveedor" required>${activeProviders.map(x=>`<option value="${x.id}">${esc(x.nombre)}</option>`).join('')}</select></label><label>Número / referencia<input name="numero" value="${esc(order?.numero||'')}"></label></div><label>Observaciones<textarea name="observaciones" rows="2">${esc(order?.observaciones||'')}</textarea></label><div class="section-head"><div><strong>Líneas</strong><div class="meta">La propuesta puede modificarse antes de cursar.</div></div><button type="button" class="secondary small" id="eqAddOrderLine">+ Línea manual</button></div><div id="eqOrderLines"></div><div class="modal-actions"><button type="button" class="secondary cancel">Cancelar</button><button type="submit" class="primary">Guardar borrador</button></div>`,{wide:true});
  d.querySelector('[name=proveedor]').value=order?.proveedor_id||activeProviders[0].id;d.querySelector('.cancel').onclick=()=>d.close();
  const draw=()=>{const box=d.querySelector('#eqOrderLines');box.innerHTML=`<div class="table-wrap"><table><thead><tr><th>Artículo</th><th>Talla</th><th>Jugador/dorsal</th><th>Cantidad</th><th>Origen</th><th></th></tr></thead><tbody>${equipmentOrderDraftLines.map((x,i)=>{const j=equipmentRows.players.find(p=>p.id===x.jugador_id);return `<tr><td>${esc(equipmentArticleName(x.articulo_id))}</td><td>${esc(x.talla)}</td><td>${x.jugador_id?`${esc(equipmentPersonName(j?.persona_id))} · #${x.dorsal}`:'—'}</td><td><input class="eq-line-qty" data-i="${i}" type="number" min="1" value="${x.cantidad}" ${x.jugador_id?'readonly':''}></td><td>${x.origen==='sugerida'?'Sugerida':'Manual'}</td><td><button type="button" class="icon-button eq-remove-line" data-i="${i}">✕</button></td></tr>`}).join('')||'<tr><td colspan="6">Añade al menos una línea.</td></tr>'}</tbody></table></div>`;box.querySelectorAll('.eq-line-qty').forEach(x=>x.onchange=()=>equipmentOrderDraftLines[Number(x.dataset.i)].cantidad=Number(x.value));box.querySelectorAll('.eq-remove-line').forEach(x=>x.onclick=()=>{equipmentOrderDraftLines.splice(Number(x.dataset.i),1);draw()})};draw();
  d.querySelector('#eqAddOrderLine').onclick=()=>equipmentAddManualOrderLine(draw);
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();if(!equipmentOrderDraftLines.length){showAppMessage('El pedido necesita al menos una línea.');return}const f=e.currentTarget;const payload=equipmentOrderDraftLines.map(x=>({articulo_id:x.articulo_id,talla:x.talla,cantidad:x.cantidad,precio_unitario:x.precio_unitario??null,jugador_id:x.jugador_id||null,dorsal:x.dorsal??null,origen:x.origen||'manual'}));const {error}=await sb.rpc('equipacion_guardar_pedido_borrador',{p_temporada_id:season,p_proveedor_id:f.proveedor.value,p_lineas:payload,p_pedido_id:order?.id||null,p_numero:f.numero.value.trim()||null,p_observaciones:f.observaciones.value.trim()||null});if(error){showAppMessage(error.message);return}d.close();await loadEquipmentData({tab:'orders'})};
}
function equipmentAddManualOrderLine(redraw){
  const configuredIds=new Set((equipmentRows.packArticles||[]).filter(x=>(equipmentRows.allPacks||[]).some(p=>p.id===x.pack_id&&p.activo)).map(x=>x.articulo_id));
  const arts=(equipmentRows.allArticles||equipmentRows.articles).filter(a=>a.activo&&configuredIds.has(a.id)),players=equipmentRows.players;
  if(!arts.length){showAppMessage('Configura primero artículos dentro de un pack activo de la temporada.');return}
  const d=equipmentDynamicDialog('Añadir línea manual',`<div class="form-grid"><label>Artículo<select name="articulo">${arts.map(a=>`<option value="${a.id}">${esc(equipmentArticleLabel(a))}</option>`).join('')}</select></label><label>Talla<select name="talla"></select></label><label>Cantidad<input name="cantidad" type="number" min="1" value="1"></label><label class="personalized hidden">Jugador<select name="jugador">${players.map(j=>`<option value="${j.id}">${esc(equipmentPersonName(j.persona_id))}</option>`).join('')}</select></label><label class="personalized hidden">Dorsal<input name="dorsal" type="number" min="1" max="99"></label></div><div class="modal-actions"><button type="button" class="secondary cancel">Cancelar</button><button type="submit" class="primary">Añadir</button></div>`);
  const sync=()=>{const a=arts.find(x=>x.id===d.querySelector('[name=articulo]').value),on=!!a?.personalizable_dorsal;d.querySelector('[name=talla]').innerHTML=equipmentSizeOptions(a);d.querySelectorAll('.personalized').forEach(x=>x.classList.toggle('hidden',!on));d.querySelector('[name=cantidad]').value=on?1:d.querySelector('[name=cantidad]').value;d.querySelector('[name=cantidad]').readOnly=on};sync();d.querySelector('[name=articulo]').onchange=sync;d.querySelector('.cancel').onclick=()=>d.close();d.querySelector('form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget,a=arts.find(x=>x.id===f.articulo.value),on=!!a?.personalizable_dorsal;if(on&&!f.dorsal.value){showAppMessage('Indica el dorsal.');return}equipmentOrderDraftLines.push({articulo_id:f.articulo.value,talla:f.talla.value,cantidad:on?1:Number(f.cantidad.value),jugador_id:on?f.jugador.value:null,dorsal:on?Number(f.dorsal.value):null,origen:'manual'});d.close();redraw()};
}
async function equipmentOpenOrderDetail(order){
  const [lr,rr]=await Promise.all([sb.from('equipacion_pedido_lineas').select('*').eq('pedido_id',order.id),sb.from('equipacion_recepciones').select('*,equipacion_recepcion_lineas(*)').eq('pedido_id',order.id).order('fecha_recepcion',{ascending:false})]);if(lr.error||rr.error){showAppMessage((lr.error||rr.error).message);return}const lines=lr.data||[],recs=rr.data||[];
  const accepted=id=>recs.flatMap(r=>r.equipacion_recepcion_lineas||[]).filter(x=>x.pedido_linea_id===id).reduce((a,x)=>a+Number(x.cantidad_aceptada||0),0);
  const d=equipmentDynamicDialog(`Pedido ${order.numero||''}`,`<div class="equipment-order-meta"><span>${equipmentStatusBadge(order.estado||'—')}</span><span><strong>Proveedor:</strong> ${esc(order.proveedor_nombre||'—')}</span><span><strong>Fecha:</strong> ${esc(order.fecha_pedido||'—')}</span></div><div class="table-wrap"><table><thead><tr><th>Artículo</th><th>Talla</th><th>Personalización</th><th>Pedido</th><th>Aceptado</th><th>Pendiente</th></tr></thead><tbody>${lines.map(x=>`<tr><td>${esc(equipmentArticleName(x.articulo_id))}</td><td>${esc(x.talla)}</td><td>${x.dorsal?`#${x.dorsal}`:'—'}</td><td>${x.cantidad_pedida}</td><td>${accepted(x.id)}</td><td>${Math.max(0,x.cantidad_pedida-accepted(x.id))}</td></tr>`).join('')}</tbody></table></div><div class="modal-actions"><button type="button" class="secondary close">Cerrar</button>${order.estado==='borrador'?'<button type="button" class="secondary edit">Editar</button><button type="button" class="primary place">Cursar pedido</button>':''}${['pedido','parcialmente_recibido'].includes(order.estado)?'<button type="button" class="primary receive">Registrar recepción</button>':''}</div>`,{wide:true});d.querySelector('.close').onclick=()=>d.close();d.querySelector('.edit')?.addEventListener('click',()=>{d.close();equipmentOpenOrderEditor(order)});d.querySelector('.place')?.addEventListener('click',async()=>{if(!await showAppConfirm({eyebrow:'PEDIDOS',title:'Cursar pedido',message:'El pedido dejará de ser editable y pasará a seguimiento de recepción.',confirmLabel:'Cursar pedido'}))return;const {error}=await sb.rpc('equipacion_cursar_pedido',{p_pedido_id:order.id});if(error){showAppMessage(error.message);return}d.close();await loadEquipmentData({tab:'orders'})});d.querySelector('.receive')?.addEventListener('click',()=>{d.close();equipmentOpenReception(order,lines,accepted)});
}
function equipmentOpenReception(order,lines,accepted){
  const pending=lines.filter(x=>x.cantidad_pedida-accepted(x.id)>0);const d=equipmentDynamicDialog('Registrar recepción',`<div class="form-grid"><label>Fecha<input name="fecha" type="date" value="${new Date().toISOString().slice(0,10)}"></label><label>Referencia<input name="referencia"></label></div><div class="table-wrap"><table><thead><tr><th>Artículo</th><th>Pendiente</th><th>Recibido</th><th>Aceptado</th><th>Incidencia</th></tr></thead><tbody>${pending.map((x,i)=>`<tr data-line="${x.id}"><td>${esc(equipmentArticleName(x.articulo_id))} · ${esc(x.talla)}</td><td>${x.cantidad_pedida-accepted(x.id)}</td><td><input name="rec_${i}" type="number" min="0" max="${x.cantidad_pedida-accepted(x.id)}" value="0"></td><td><input name="acc_${i}" type="number" min="0" max="${x.cantidad_pedida-accepted(x.id)}" value="0"></td><td><input name="obs_${i}"></td></tr>`).join('')}</tbody></table></div><label>Observaciones generales<textarea name="observaciones" rows="2"></textarea></label><div class="modal-actions"><button type="button" class="secondary cancel">Cancelar</button><button type="submit" class="primary">Registrar recepción</button></div>`,{wide:true});d.querySelector('.cancel').onclick=()=>d.close();d.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,payload=[];pending.forEach((x,i)=>{const r=Number(f[`rec_${i}`].value),a=Number(f[`acc_${i}`].value);if(r>0)payload.push({pedido_linea_id:x.id,cantidad_recibida:r,cantidad_aceptada:a,observaciones:f[`obs_${i}`].value.trim()||null})});if(!payload.length){showAppMessage('Indica al menos una cantidad recibida.');return}if(payload.some(x=>x.cantidad_aceptada>x.cantidad_recibida)){showAppMessage('La cantidad aceptada no puede superar la recibida.');return}const {error}=await sb.rpc('equipacion_registrar_recepcion_pedido',{p_pedido_id:order.id,p_lineas:payload,p_fecha_recepcion:f.fecha.value,p_referencia:f.referencia.value.trim()||null,p_observaciones:f.observaciones.value.trim()||null});if(error){showAppMessage(error.message);return}d.close();await loadEquipmentData({tab:'orders'})};
}

function renderEquipment(){
  const c=$('#equipmentContent');if(!c||!equipmentAllowed())return;
  if(equipmentLoadState==='loading')return;
  if(equipmentLoadState==='error'){c.innerHTML=`<div class="equipment-load-state error"><div><strong>No se han podido cargar las equipaciones</strong><p>${esc(equipmentLoadError||'Error desconocido.')}</p><button class="primary small" id="retryEquipmentLoad" type="button">Reintentar</button></div></div>`;$('#retryEquipmentLoad')?.addEventListener('click',loadEquipmentData);return}
  const {needs,stock,purchase,orders,numbers,stockLots}=equipmentRows,lifecycle=equipmentLifecycleRows(),deliveryGroups=equipmentDeliveryGroupRows();
  const pendingSizes=lifecycle.filter(x=>x.stage==='Pendiente de tallas').length,pendingValidation=lifecycle.filter(x=>x.stage==='Pendiente validación').length;
  $('#equipmentNeedCount').textContent=needs.length;
  $('#equipmentPendingCount').textContent=pendingSizes+pendingValidation;
  $('#equipmentStockCount').textContent=stock.reduce((a,x)=>a+Number(x.cantidad_disponible||0),0);
  $('#equipmentPurchaseCount').textContent=purchase.reduce((a,x)=>a+Number(x.falta_comprar||0),0);
  if(equipmentTab==='summary'){
    const partial=deliveryGroups.filter(x=>x.state==='parcial').length,validHistoric=stockLots.filter(x=>x.estado==='valido'&&x.temporada_origen_id!==dbActiveSeason()?.id).reduce((a,x)=>a+Number(x.cantidad_disponible||0),0);
    c.innerHTML=`<div class="equipment-panel-head"><div><span class="eyebrow dark">Situación de temporada</span><h2>Resumen operativo</h2><p class="meta">De la validación de personas a la entrega de prendas, con demanda y stock trazables.</p></div></div><div class="equipment-summary-grid">
      <article class="info-card"><strong>Por confirmar</strong><p>${pendingValidation} pendientes de validación · ${pendingSizes} pendientes de tallas.</p></article>
      <article class="info-card"><strong>Demanda confirmada</strong><p>${needs.length} necesidades ya pueden alimentar stock y pedidos.</p></article>
      <article class="info-card"><strong>Entregas</strong><p>${partial} packs parciales · ${deliveryGroups.filter(x=>x.state==='entregado').length} completos.</p></article>
      <article class="info-card"><strong>Stock reutilizable</strong><p>${validHistoric} unidades válidas procedentes de temporadas anteriores.</p></article>
    </div>`;
  }else if(equipmentTab==='needs'){
    const pageRows=pagedRows('equipmentNeeds',lifecycle);
    c.innerHTML=`<div class="equipment-panel-head"><div><span class="eyebrow dark">Campaña de tallas</span><h2>Equipación y tallas</h2><p class="meta">El club valida primero a la persona. Solo después se solicitan tallas y, al confirmarlas, nace la necesidad logística.</p></div></div>
    <div id="equipmentNeedsPaginationTop" class="list-pagination top"></div>
    <div class="table-wrap"><table><thead><tr><th>Persona</th><th>Perfil</th><th>Situación</th><th>Talla</th><th>Excepciones</th><th>Equipación</th></tr></thead><tbody>${pageRows.items.map(x=>`<tr><td><strong>${esc(equipmentPersonName(x.sp.persona_id))}</strong></td><td>${esc(x.sp.faceta||'—')}</td><td>${equipmentStatusBadge(x.stage,x.cls)}</td><td>${x.size?.confirmada_at?`<span class="size-chip">${esc(x.size.talla_general||'—')}</span>`:'—'}</td><td>${x.size?equipmentExceptionCount(x.sp.persona_id)||'—':'—'}</td><td>${x.need?`${esc(equipmentPackName(x.need.pack_id))}${x.need.reutiliza_entrenamiento?' · reutiliza entrenamiento':''}`:'—'}</td></tr>`).join('')||'<tr><td colspan="6">No hay personas habilitadas para la campaña de equipación.</td></tr>'}</tbody></table></div><div id="equipmentNeedsPagination" class="list-pagination"></div>`;
    renderListPagination('equipmentNeeds',pageRows.total,lifecycle.length,renderEquipment);
  }else if(equipmentTab==='stock'){
    const lotRows=[...stockLots].sort((a,b)=>equipmentArticleName(a.articulo_id).localeCompare(equipmentArticleName(b.articulo_id),'es')||String(a.talla).localeCompare(String(b.talla),'es'));
    const pageRows=pagedRows('equipmentStock',lotRows);
    c.innerHTML=`<div class="equipment-panel-head"><div><span class="eyebrow dark">Existencias físicas</span><h2>Stock y procedencia</h2><p class="meta">La disponibilidad para la temporada depende de la vigencia de cada lote; el stock histórico no se pierde ni se mezcla con el actual.</p></div><div class="equipment-head-actions"><button type="button" class="secondary small" id="eqManageCatalogs">Proveedores y marcas</button><button type="button" class="primary small" id="eqRegisterExistingStock">+ Registrar stock existente</button></div></div>
    <div id="equipmentStockPaginationTop" class="list-pagination top"></div>
    <div class="table-wrap"><table><thead><tr><th>Artículo</th><th>Talla</th><th>Marca</th><th>Proveedor</th><th>Origen</th><th>Físico</th><th>Reservado</th><th>Vigencia</th><th>Disponible</th></tr></thead><tbody>${pageRows.items.map(x=>`<tr><td><strong>${esc(equipmentArticleName(x.articulo_id))}</strong></td><td>${esc(x.talla||'—')}</td><td>${esc(equipmentBrandName(x.marca_id))}</td><td>${esc(x.proveedor_nombre||equipmentProviderName(x.proveedor_id))}</td><td>${esc(equipmentStockOriginLabel(x))}</td><td>${x.cantidad_fisica||0}</td><td>${x.cantidad_reservada||0}</td><td>${equipmentStatusBadge(equipmentStockLotStateLabel(x),x.estado==='valido'?'complete':x.estado==='no_valido'?'muted':'warning')}</td><td><strong>${x.cantidad_disponible||0}</strong></td></tr>`).join('')||'<tr><td colspan="10">No hay lotes de stock registrados.</td></tr>'}</tbody></table></div><div id="equipmentStockPagination" class="list-pagination"></div>
    ${purchase.length?`<div class="equipment-secondary-block"><div class="section-head"><div><strong>Necesidades sin cubrir</strong><div class="meta">Calculadas sobre la demanda confirmada y el stock disponible.</div></div></div><div class="table-wrap"><table><thead><tr><th>Artículo</th><th>Talla</th><th>Falta comprar</th></tr></thead><tbody>${purchase.filter(x=>Number(x.falta_comprar||0)>0).map(x=>`<tr><td>${esc(equipmentArticleName(x.articulo_id))}</td><td>${esc(x.talla||'—')}</td><td><strong>${x.falta_comprar||0}</strong></td></tr>`).join('')||'<tr><td colspan="3">La demanda confirmada está cubierta.</td></tr>'}</tbody></table></div></div>`:''}`;
    renderListPagination('equipmentStock',pageRows.total,lotRows.length,renderEquipment);
    $('#eqManageCatalogs')?.addEventListener('click',equipmentOpenCatalogs);$('#eqRegisterExistingStock')?.addEventListener('click',equipmentOpenExistingStock);if(!equipmentRows.providers||!equipmentRows.brands)equipmentEnsureCatalogs().then(()=>{if(equipmentTab==='stock')renderEquipment()}).catch(()=>{});
  }else if(equipmentTab==='orders'){
    const pageRows=pagedRows('equipmentOrders',orders);
    c.innerHTML=`<div class="equipment-panel-head"><div><span class="eyebrow dark">Compras y recepción</span><h2>Pedidos</h2><p class="meta">Borradores editables, pedidos cursados y recepciones parciales con trazabilidad.</p></div><div class="equipment-head-actions"><button type="button" class="secondary small" id="eqManageCatalogsOrders">Proveedores y marcas</button><button type="button" class="primary small" id="eqNewOrder">+ Nuevo pedido</button></div></div><div id="equipmentOrdersPaginationTop" class="list-pagination top"></div><div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Número</th><th>Proveedor</th><th>Estado</th><th>Observaciones</th></tr></thead><tbody>${pageRows.items.map(x=>`<tr class="equipment-order-row" data-order-id="${x.id}"><td>${esc(x.fecha_pedido||'—')}</td><td><strong>${esc(x.numero||'Sin número')}</strong></td><td>${esc(x.proveedor_nombre||'—')}</td><td>${equipmentStatusBadge(x.estado||'—')}</td><td>${esc(x.observaciones||'')}</td></tr>`).join('')||'<tr><td colspan="5">Sin pedidos registrados.</td></tr>'}</tbody></table></div><div id="equipmentOrdersPagination" class="list-pagination"></div>`;
    renderListPagination('equipmentOrders',pageRows.total,orders.length,renderEquipment);
    $('#eqNewOrder')?.addEventListener('click',()=>equipmentOpenOrderEditor());$('#eqManageCatalogsOrders')?.addEventListener('click',equipmentOpenCatalogs);$$('[data-order-id]').forEach(r=>r.addEventListener('click',()=>equipmentOpenOrderDetail(orders.find(x=>x.id===r.dataset.orderId))));
  }else if(equipmentTab==='config'){
    equipmentRenderConfiguration(c);
  }else{
    renderEquipmentOperations(c,deliveryGroups);
  }
}


function setView(id){if(currentRole==='coach'&&id!=='rostersView')id='rostersView';if(id!=='medicalView')medicalDetailSerial++;if(id!=='clubView'){fichasDetailSerial++;if(!$('#adminPlayerModal')?.open)fichasDetail=null;}['clubView','medicalView','coachesView','structureView','rostersView','historyView','usersView','personsView','equipmentView','sponsorsView'].forEach(v=>$('#'+v)?.classList.toggle('active',v===id));$$('.club-nav .nav-item').forEach(x=>x.classList.toggle('active',x.dataset.clubView===id))}
function resetClubViewForIdentityChange(message='Cargando datos del perfil…'){
  ['statPlayers','statComplete','statDocs','statReview','statMedical90','statAdult30','statPaymentPending'].forEach(id=>{const el=$('#'+id);if(el)el.textContent='—'});
  const search=$('#searchInput');if(search)search.value='';
  const status=$('#statusFilter');if(status)status.value='all';
  const owner=$('#clubPendingActorFilter');if(owner)owner.value='all';
  const category=$('#clubCategoryFilter');if(category)category.value='all';
  const active=$('#clubActiveFilter');if(active)active.value='active';
  ['clubTeamFilter','clubPaymentFilter','clubMedicalFilter'].forEach(id=>{const el=$('#'+id);if(el)el.value='all';});
  clubQuickFilter='all';fch4FocusedTaskKey=null;fch4VisibleTasks=[];fch4ContextTasksByScope=new Map();setFch4ViewMode('control');resetListPage('club');
  const board=$('#fch4ControlBoard');if(board)board.innerHTML=`<p class="ops-empty">${esc(message)}</p>`;
  const table=$('#adminTable');if(table)table.innerHTML=`<tr><td colspan="7">${esc(message)}</td></tr>`;
  const pagination=$('#clubPagination');if(pagination)pagination.innerHTML='';
  const paginationTop=$('#clubPaginationTop');if(paginationTop)paginationTop.innerHTML='';
  const count=$('#clubResultCount');if(count)count.textContent='';
}
function resetMedicalViewForIdentityChange(message='Cargando datos del perfil…'){
  ['medicalTotal','medicalOk','medicalSoon','medicalExpired'].forEach(id=>{const el=$('#'+id);if(el)el.textContent='—'});
  const search=$('#medicalSearch');if(search)search.value='';
  const filter=$('#medicalFilter');if(filter)filter.value='all';
  medicalQuickFilter='all';resetListPage('medical');
  const table=$('#medicalTable');if(table)table.innerHTML=`<tr><td colspan="6">${esc(message)}</td></tr>`;
  const pagination=$('#medicalPagination');if(pagination)pagination.innerHTML='';
  const paginationTop=$('#medicalPaginationTop');if(paginationTop)paginationTop.innerHTML='';
}
function resetSensitiveContextForIdentityChange(message='Cargando datos del perfil…'){
  ['rostersContent','historyPlayersContent','historyTrajectory','teamRosterContent','structureUnassignedContent'].forEach(id=>{const el=$('#'+id);if(el)el.replaceChildren();});
  inactiveHistorySnapshot=null;
  identityContextGeneration++;
  clubLoadSerial++;clubRenderSerial++;clubLoadInFlight=null;
  medicalListSerial++;medicalRenderSerial++;medicalListInFlight=null;medicalListSnapshot=null;
  medicalDetailSerial++;independentMedicalDetailTarget=null;
  fichasListSerial++;fichasListSnapshot=null;fichasListInFlight=null;fichasDetailSerial++;fichasDetail=null;fichasDetailStale=false;
  if($('#adminPlayerModal')?.open)$('#adminPlayerModal').close();
  if($('#coachPlayerFollowupModal')?.open)$('#coachPlayerFollowupModal').close();
  if($('#coachPlayerFollowupBody'))$('#coachPlayerFollowupBody').replaceChildren();
  invalidateRosterRead();remoteClubPlayers=[];remoteMedicalRows=[];remoteMedicalAppointments=[];rffmResultsByTeam.clear();rffmLastBulkUpdate=null;rffmLastCoachRefresh=null;
  resetClubViewForIdentityChange(message);
  resetMedicalViewForIdentityChange(message);
  const results=$('#rffmResultsContent');if(results)results.innerHTML='';
}
function showRoleChooser(force=false){
  if(!currentUser)return;const roles=availableRoles(currentUser);if(!roles.length){regPeopleShowOnboarding();return}if(roles.length<=1&&!force){currentRole=roles[0]||'family';localStorage.setItem(K.sessionRole,currentRole);showApp();return}
  $('#roleChooserList').innerHTML=roles.map(r=>`<button type="button" class="role-choice" data-role="${esc(r)}"><strong>${esc(roleLabel(r))}</strong><span>${r==='family'?'Gestionar menores a tu cargo':r==='player'?'Gestionar tu propia ficha':r==='coach'?'Acceder a los jugadores de tus equipos':r==='club'?'Gestión deportiva del club':'Administración completa del sistema'}</span></button>`).join('');
  $$('.role-choice').forEach(b=>b.onclick=async()=>{const previousRole=currentRole;currentRole=b.dataset.role;if(previousRole!==currentRole)resetSensitiveContextForIdentityChange(currentRole==='coach'?'Cargando tus jugadores…':'Cargando datos del perfil…');localStorage.setItem(K.sessionRole,currentRole);$('#roleChooserModal').close();recordAudit('Cambio de perfil','',roleLabel(currentRole));showApp();await restoreNavigationSnapshot()});$('#roleChooserModal').showModal()
}
function showApp(options={}){
  hideSessionRestoring();$('#regPeopleOnboarding')?.classList.add('hidden');const preserveView=Boolean(options.preserveView);
  if(!currentRole||!roleAvailable(currentUser,currentRole)){currentRole=availableRoles(currentUser)[0]||null}if(!currentRole)return;
  if(currentUser?.source==='supabase'&&!activeCanonicalRoleCode()){console.warn('RBAC profile mismatch',{activeLegacyRole:currentRole,availableProfiles:(currentUser.profiles||[]).map(p=>p.roleCode)});}
  $('#authScreen').classList.add('hidden');$('#appShell').classList.remove('hidden');$('#currentRoleLabel').textContent=roleLabel(currentRole);setTimeout(syncClubSidebar,0);renderSeasonContextHeader();$('#roleSwitchButton').classList.toggle('hidden',availableRoles(currentUser).length<2);
  const familyLike=['family','player'].includes(currentRole);
  $('#familyNav').classList.toggle('hidden',!familyLike);$('#clubNav').classList.toggle('hidden',familyLike);$('#familyView').classList.toggle('active',familyLike);
  if(familyLike){syncFamilyPlayerSidebarTitle();['clubView','medicalView','coachesView','structureView','rostersView','historyView','usersView','personsView','equipmentView','sponsorsView'].forEach(v=>$('#'+v)?.classList.remove('active'));$('#addPlayerButton').classList.toggle('hidden',currentRole==='player');$('#familyHeroEyebrow').textContent=currentRole==='player'?'Área del jugador':'Área de familias';$('#familyHeroTitle').textContent=currentRole==='player'?'Gestiona tu ficha desde el móvil':'Gestiona la ficha de los menores a tu cargo';$('#familyHeroText').textContent=currentRole==='player'?'Consulta tu inscripción, documentación y estado federativo.':'Completa datos, adjunta documentación y consulta el estado de cada inscripción.';$('#familyTitle').textContent=currentRole==='player'?'Mi ficha':currentUser.name;const fpEyebrow=$('#familyPlayersSection .eyebrow');if(fpEyebrow){fpEyebrow.hidden=currentRole==='player';fpEyebrow.textContent='Mis jugadores';}const fsEyebrow=$('#familyStatusSection .eyebrow');if(fsEyebrow)fsEyebrow.textContent=currentRole==='player'?'Estado de mi ficha':'Estado familiar';(currentUser.source==='supabase'?renderRemoteFamily():renderFamily());return}
  $('#familyView').classList.remove('active');if(!preserveView||!activeClubViewId()||(currentRole==='coach'&&activeClubViewId()!=='rostersView'))setView(currentRole==='coach'?'rostersView':'clubView');const isCoach=currentRole==='coach';applyCapabilityNavigation();
  const openCoachModal=$('#openCoachModal');
  if(openCoachModal)openCoachModal.style.display=can('coaches.manage')?'inline-flex':'none';
  if($('#paymentPendingStat'))$('#paymentPendingStat').style.display=isCoach?'none':'';if($('#paymentTableHead'))$('#paymentTableHead').style.display=isCoach?'none':'';if(isCoach&&clubQuickFilter==='payment')clubQuickFilter='all';
  const clubNav=$('#clubNav'),clubHeroTitle=$('#clubHeroTitle'),clubHeroText=$('#clubHeroText');
  if(clubNav)clubNav.style.gridTemplateColumns='';
  if(clubHeroTitle)clubHeroTitle.textContent=isCoach?'Jugadores de mis equipos':'Control de fichas federativas';
  if(clubHeroText)clubHeroText.textContent=isCoach?'Consulta los jugadores asignados a tus equipos con una asignación vigente.':'Revisa inscripciones, representación, equipos, reconocimientos y preparación federativa.';
  // V96.4.25: render/load only the active view. Hidden sections used to preload
  // Club + RRMM + Coaches + Structure + Sponsors (+ Persons for Admin), retaining
  // several production-sized domains in every tab even when never opened.
  const activeView=activeClubViewId()||'clubView';
  if(activeView==='clubView')renderClub();
  else if(activeView==='rostersView')renderAssignedRosters();
}

function renderFamily(){
  const mine=familyAccessPlayers();
  $('#playersList').innerHTML=mine.length?mine.map(p=>{const v=playerVM(p),i=v.i;if(!i)return '';const rep=v.rep;const repLine=currentRole==='player'?'Autorrepresentación activa':`Tutor activo: ${esc(repUserName(rep))}`;return `<article class="player-card ${i.familyActionRequired?'needs-action':''}"><div class="row"><div><h3>${esc(p.name)}</h3><div class="meta">${esc(v.category)} · ${esc(seasonName(i.seasonId))}</div></div><span class="status ${i.familyActionRequired?'returned':i.status}">${i.familyActionRequired?'↩ Revisar':i.status==='complete'?'✓ Completa':'⚠ Pendiente'}</span></div><div class="meta representation-line">${repLine}</div>${i.familyActionRequired?`<div class="family-alert"><strong>El club solicita cambios</strong><p>${esc(i.returnMessage||'Revisa la información de la ficha.')}</p><button class="primary small edit-family" data-id="${esc(p.id)}">Revisar y modificar</button></div>`:''}<div class="checklist"><div class="check"><span>Datos personales</span><strong>${p.data?'✓':'!'}</strong></div><div class="check"><span>Documentación</span><strong>${esc(i.docs)}</strong></div><div class="check"><span>Equipo</span><strong>${esc(v.team)}</strong></div><div class="check"><span>Federación</span><strong>${esc(i.federation)}</strong></div></div></article>`}).join(''):'<div class="empty-card">No hay jugadores asociados a tu cuenta.</div>';
  $$('.edit-family').forEach(b=>b.onclick=()=>openPlayerForEdit(b.dataset.id));$('#familyPlayerCount').textContent=currentRole==='player'?'1 jugador · autorrepresentación':`${mine.length} ${mine.length===1?'jugador representado':'jugadores representados'}`;
}
function quickFilterLabel(kind,value){const maps={club:{all:'Todos los jugadores',complete:'Completos',docs:'Documentos pendientes',review:'Por revisar',medical90:'RRMM vence ≤ 90 días',adult30:'Mayoría de edad ≤ 30 días',payment:'Pago pendiente'},medical:{all:'Todos los jugadores',ok:'Vigente > 90 días',soon:'Vence ≤ 90 días',expired_or_missing:'Vencidos / sin RRMM'}};return maps[kind]?.[value]||value}
function updateQuickFilterUI(){
  $$('[data-club-quick]').forEach(x=>{const active=x.dataset.clubQuick===clubQuickFilter;x.classList.toggle('active-filter',active);x.setAttribute('aria-pressed',String(active));});
  $$('[data-medical-quick]').forEach(x=>{const active=x.dataset.medicalQuick===medicalQuickFilter;x.classList.toggle('active-filter',active);x.setAttribute('aria-pressed',String(active));});
  const c=$('#clubQuickFilterChip');if(c){c.classList.toggle('hidden',clubQuickFilter==='all');c.innerHTML=clubQuickFilter==='all'?'':`Filtro rápido: <strong>${esc(quickFilterLabel('club',clubQuickFilter))}</strong> <button type="button" aria-label="Quitar filtro">×</button>`;const b=c.querySelector('button');if(b)b.onclick=()=>{clubQuickFilter='all';renderClub()}}
  const m=$('#medicalQuickFilterChip');if(m){m.classList.toggle('hidden',medicalQuickFilter==='all');m.innerHTML=medicalQuickFilter==='all'?'':`Filtro rápido: <strong>${esc(quickFilterLabel('medical',medicalQuickFilter))}</strong> <button type="button" aria-label="Quitar filtro">×</button>`;const b=m.querySelector('button');if(b)b.onclick=()=>{medicalQuickFilter='all';if(canUseIndependentMedicalList())renderRemoteMedical({refresh:false});else renderMedical()}}
}
function renderClub(){if(currentUser?.source==='supabase')return renderRemoteClub({refresh:canUseFastFichas()?fichasListSnapshot?.key!==fichasListContextKey():!remoteClubPlayers.length});return renderLocalClub();}
function renderLocalClub(){
  if(fch4ViewMode!=='list')setFch4ViewMode('list'); // Local prototype has no remote control board.
  const board=$('#fch4ControlBoard');if(board)board.innerHTML='<p class="ops-empty">El Centro de Control requiere datos autorizados de Supabase. Se mantiene disponible el listado local.</p>';
  const source=visiblePlayers().map(playerVM).filter(v=>v.i);
  fillOperationalTeamFilter($('#clubTeamFilter'),currentSeasonTeams().filter(t=>t.active));
  const tf=$('#clubTeamFilter')?.value||'all',pf=$('#clubPaymentFilter')?.value||'all',mf=$('#clubMedicalFilter')?.value||'all';
  const q=$('#searchInput').value.trim().toLowerCase(),f=$('#statusFilter').value,cf=$('#clubCategoryFilter')?.value||'all',af=$('#clubActiveFilter')?.value||'active';
  const catSel=$('#clubCategoryFilter');if(catSel){const prev=catSel.value||'all';catSel.innerHTML='<option value="all">Todas las categorías</option>'+categories.filter(c=>c.active).map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');if([...catSel.options].some(o=>o.value===prev))catSel.value=prev}
  const rows=source.filter(v=>{const d=daysTo18(v.p);const quick=clubQuickFilter==='all'||(clubQuickFilter==='complete'&&v.i.status==='complete')||(clubQuickFilter==='docs'&&v.i.docs!=='Completa')||(clubQuickFilter==='review'&&(v.i.workflow==='review'||v.i.familyActionRequired))||(clubQuickFilter==='medical90'&&medicalState(latestMedical(v.p.id)).key==='soon')||(clubQuickFilter==='adult30'&&d!==null&&d>=0&&d<=30&&!currentPlayerUser(v.p));return quick&&(f==='all'||v.i.status===f)&&(cf==='all'||v.i.categoryId===cf)&&(af==='all'||(af==='active')===(v.p.active!==false))&&(tf==='all'||(tf==='unassigned'?!activeTeamAssignment(v.p.id):activeTeamAssignment(v.p.id)?.teamId===tf))&&(pf==='all'||pf==='pending')&&(mf==='all'||medicalState(latestMedical(v.p.id)).key!=='ok')&&v.p.name.toLowerCase().includes(q)});
  const sortedRows=sportingListSort(rows,v=>({category:v.category,team:v.team,name:v.p.name,id:v.p.id}));
  $('#adminTable').innerHTML=sortedRows.length?sortedRows.map(v=>`<tr class="admin-row" data-id="${esc(v.p.id)}" tabindex="0"><td><strong>${esc(v.p.name)}</strong></td><td>${esc(v.category)}</td><td>${esc(v.team)}</td><td><span class="workflow-pill ${esc(v.i.workflow)}">${esc(workflowLabel(v.i.workflow))}</span></td><td>${esc([!v.p.data?'Datos':null,v.i.docs!=='Completa'?'Documentación':null,!activeTeamAssignment(v.p.id)?'Equipo':null].filter(Boolean).join(' · ')||'—')}</td><td>—</td><td><span class="status ${medicalVisualClass(medicalState(latestMedical(v.p.id)))}">${esc(medicalState(latestMedical(v.p.id)).label)}</span></td></tr>`).join(''):'<tr><td colspan="7">No hay jugadores que coincidan con los filtros.</td></tr>';
  $$('.admin-row').forEach(r=>{r.onclick=()=>openAdminPlayer(r.dataset.id);r.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openAdminPlayer(r.dataset.id)}}});
  const operational=source.filter(v=>v.p.active!==false);$('#statPlayers').textContent=operational.length;$('#statComplete').textContent=operational.filter(v=>v.i.status==='complete').length;$('#statDocs').textContent=operational.filter(v=>v.i.docs!=='Completa').length;$('#statReview').textContent=operational.filter(v=>v.i.workflow==='review'||v.i.familyActionRequired).length;$('#statMedical90').textContent=operational.filter(v=>medicalState(latestMedical(v.p.id)).key==='soon').length;$('#statAdult30').textContent=operational.filter(v=>{const d=daysTo18(v.p);return d!==null&&d>=0&&d<=30&&!currentPlayerUser(v.p)}).length;updateQuickFilterUI();
}
function adultAlertHtml(p){const d=daysTo18(p),a=ageOn(p.birth);if(a!==null&&a>=18&&!currentPlayerUser(p)&&!activeRepresentation(p.id)?.legalException)return '<div class="meta adult-alert">⚠ Pendiente autorrepresentación</div>';if(d!==null&&d>=0&&d<=30&&!currentPlayerUser(p))return `<div class="meta adult-alert">Cumple 18 en ${d} días</div>`;return ''}

function formatDateTime(v){if(!v)return '—';const d=new Date(v);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('es-ES',{dateStyle:'short',timeStyle:'short'}).format(d)}
function medicalState(m,today=isoToday()){if(!m?.expiry)return {key:'missing',label:'Sin fecha',days:null,window:null};const days=dayDiff(today,m.expiry);if(days<0)return {key:'expired',label:'Vencido',days,window:'expired'};if(days<=30)return {key:'soon',label:`Vence en ${days} días`,days,window:'30'};if(days<=90)return {key:'soon',label:`Vence en ${days} días`,days,window:'90'};return {key:'ok',label:'En vigor',days,window:'ok'}}
function medicalVisualClass(m){return m?.key==='ok'?'complete':m?.key==='soon'?(m?.window==='30'?'medical-urgent':'pending'):m?.key==='awaiting_result'?'pending':'returned'}
function medicalGuidance(m,expiry){if(m?.key==='ok')return `Válido hasta ${fmt(expiry)}. No es necesario programar una renovación todavía.`;if(m?.key==='soon'&&m?.window==='30')return `Vence en los próximos 30 días${expiry?' · '+fmt(expiry):''}. Conviene programar la renovación cuanto antes.`;if(m?.key==='soon')return `Vence en los próximos 90 días${expiry?' · '+fmt(expiry):''}. Conviene planificar la renovación.`;if(m?.key==='expired')return `El reconocimiento está vencido${expiry?' desde '+fmt(expiry):''}. Programa una nueva cita RRMM.`;return 'No hay un reconocimiento médico vigente registrado. Programa una cita RRMM si corresponde.'}
// PERF-01A V96.6.44: Club-only medical list, using backend 111 and minimal RLS reads.
// Assigned-scope coaches keep the legacy route until the approved aptitud-only RPC exists.
function canUseIndependentMedicalList(){
  const env=String(window.YEBENES_ENVIRONMENT||'').toLowerCase();
  const preview=['develop','test'].includes(env)&&window.YEBENES_RRMM_FAST_PREVIEW===true;
  // In DEMO the validated read-only list is the default for Club; a failed fast
  // read falls back to the existing list for this identity/season (no retry loop).
  const approved=env==='demo'||preview;
  return approved&&window.YEBENES_RRMM_LEGACY_ONLY!==true&&
    medicalFastLegacyContextKey!==medicalListContextKey()&&
    currentRole==='club'&&currentUser?.source==='supabase'&&!!activeProfileForRole()?.grantId&&
    can('players.read_all')&&can('medical.read_all')&&can('medical.manage');
}
function medicalListContextKey(){
  return [identityContextGeneration,currentUser?.authUserId||'',currentRole||'',
    activeProfileForRole()?.grantId||'',dbActiveSeason()?.id||''].join('|');
}
function latestMedicalListItems(participants,medicalRows,appointmentRows){
  const medicalByPlayer=new Map(),medicalHistoryByPlayer=new Map(),appointmentByPlayer=new Map();
  // Reads are already ordered DESC, exactly as the legacy snapshot.
  for(const item of medicalRows){if(!medicalByPlayer.has(item.jugador_id))medicalByPlayer.set(item.jugador_id,item);if(!medicalHistoryByPlayer.has(item.jugador_id))medicalHistoryByPlayer.set(item.jugador_id,[]);medicalHistoryByPlayer.get(item.jugador_id).push(item)}
  for(const item of appointmentRows){
    if(item.estado==='programada'&&!appointmentByPlayer.has(item.jugador_id))appointmentByPlayer.set(item.jugador_id,item);
  }
  return Object.freeze(participants.map(p=>Object.freeze({
    id:p.jugador_id,personId:p.persona_id,name:[p.nombre,p.primer_apellido,p.segundo_apellido].filter(Boolean).join(' '),
    active:p.jugador_activo!==false,categoryName:p.categoria_nombre||dbCategoryName(p.categoria_id),
    teamName:p.equipo_nombre||'Sin equipo',
    medical:medicalByPlayer.get(p.jugador_id)||null,medicals:medicalHistoryByPlayer.get(p.jugador_id)||[],appointment:appointmentByPlayer.get(p.jugador_id)||null
  })));
}
function loadIndependentMedicalList(){
  const key=medicalListContextKey();
  if(medicalListInFlight?.key===key)return medicalListInFlight.promise;
  const serial=++medicalListSerial;
  const promise=loadIndependentMedicalListSnapshot(key,serial);
  medicalListInFlight={key,promise};
  promise.finally(()=>{if(medicalListInFlight?.promise===promise)medicalListInFlight=null}).catch(()=>{});
  return promise;
}
// A single PostgREST response is capped by the server's max-rows setting.
// This common reader validates exact counts on EVERY page and refuses partial data.
// The factory creates a new query every time; both RPCs and tables use this reader.
const RRMM_PAGE_SIZE=500;
function validateRrmmPage(response,label,expected,totalSoFar){
  if(response.error)throw response.error;
  if(!Array.isArray(response.data))throw new Error('RRMM: lectura incompleta de '+label);
  const count=response.count;
  if(!Number.isSafeInteger(count)||count<0)throw new Error('RRMM: total exacto ausente de '+label);
  if(expected!==null&&count!==expected)throw new Error('RRMM: total cambiado durante lectura de '+label);
  const remaining=count-totalSoFar;
  if(remaining<0||response.data.length>remaining)throw new Error('RRMM: cardinalidad incoherente en '+label);
  if(response.data.length!==Math.min(RRMM_PAGE_SIZE,remaining))
    throw new Error('RRMM: pagina vacia antes del final o truncada en '+label);
  return count;
}
async function readAllRrmmPages(label,makeQuery,isCurrent=()=>true){
  const rows=[];
  let expected=null;
  for(let start=0;;start+=RRMM_PAGE_SIZE){
    const response=await makeQuery(start,start+RRMM_PAGE_SIZE-1);
    if(!isCurrent())return null;
    expected=validateRrmmPage(response,label,expected,rows.length);
    rows.push(...response.data);
    if(rows.length===expected)return rows;
    if(start>200000)throw new Error('RRMM: limite de seguridad superado para '+label);
  }
}
async function readCompleteMedicalRelation(table,columns,ids,dateColumn){
  const chunkSize=80;
  const chunks=[];
  for(let offset=0;offset<ids.length;offset+=chunkSize)chunks.push(ids.slice(offset,offset+chunkSize));
  const results=await Promise.all(chunks.map(chunk=>readAllRrmmPages(table,(first,last)=>
    sb.from(table).select(columns,{count:'exact'}).in('jugador_id',chunk)
      .order(dateColumn,{ascending:false}).order('id',{ascending:false}).range(first,last))));
  return results.flat();
}
async function fetchIndependentMedicalRelations(ids){
  if(!ids.length)return {medicalRows:[],appointmentRows:[]};
  const [medicalRows,appointmentRows]=await Promise.all([
    readCompleteMedicalRelation('reconocimientos_medicos',
      'id,jugador_id,fecha_reconocimiento,fecha_valido_hasta,resultado',ids,'fecha_reconocimiento'),
    readCompleteMedicalRelation('citas_reconocimiento_medico',
      'id,jugador_id,fecha_hora,lugar,estado',ids,'fecha_hora')
  ]);
  return {medicalRows,appointmentRows};
}
async function loadIndependentMedicalListSnapshot(key,serial){
  const season=dbActiveSeason(),grantId=activeProfileForRole()?.grantId;
  if(!sb||!season||!grantId||!canUseIndependentMedicalList())return null;
  const isCurrent=()=>key===medicalListContextKey()&&serial===medicalListSerial&&canUseIndependentMedicalList();
  const participants=await readAllRrmmPages('participacion_autorizada_v1',(first,last)=>
    sb.rpc('participacion_autorizada_v1',{
      p_temporada_id:season.id,p_persona_rol_id:grantId
    },{count:'exact'}).order('jugador_id',{ascending:true}).range(first,last),isCurrent);
  if(!participants||!isCurrent())return null;
  const ids=[...new Set(participants.map(p=>p.jugador_id))];
  const {medicalRows,appointmentRows}=await fetchIndependentMedicalRelations(ids);
  if(!isCurrent())return null;
  // Publish one coherent result; never overwrite the shared Fichas snapshot.
  medicalListSnapshot={key,rows:latestMedicalListItems(participants,medicalRows,appointmentRows)};
  return medicalListSnapshot;
}
// Only the selected player's clinical details are read; no Fichas snapshot on modal open.
async function fetchIndependentMedicalDetail(id,base){
  // Detailed histories use the same total-exact pagination as the list. This
  // includes canceled/no-show appointments and >1000 historical episodes.
  const [medicals,allAppointments]=await Promise.all([
    readAllRrmmPages('detalle reconocimientos',(first,last)=>sb.from('reconocimientos_medicos')
      .select('id,jugador_id,fecha_reconocimiento,fecha_valido_hasta,fecha_validacion_rffm,resultado,centro_medico',{count:'exact'})
      .eq('jugador_id',id).order('fecha_reconocimiento',{ascending:false}).order('id',{ascending:false}).range(first,last)),
    readAllRrmmPages('detalle citas',(first,last)=>sb.from('citas_reconocimiento_medico')
      .select('id,jugador_id,fecha_hora,lugar,direccion,indicaciones,estado',{count:'exact'})
      .eq('jugador_id',id).order('fecha_hora',{ascending:false}).order('id',{ascending:false}).range(first,last))
  ]);
  const appointment=allAppointments.find(a=>a.estado==='programada')||null;
  let appointmentNotifications=[];
  if(appointment&&can('medical.manage')){
    try{
      appointmentNotifications=await readAllRrmmPages('avisos cita',(first,last)=>sb.from('notificaciones_salida')
        .select('id,cita_id,estado',{count:'exact'}).eq('cita_id',appointment.id)
        .order('created_at',{ascending:false}).order('id',{ascending:false}).range(first,last));
    }catch(err){console.warn('RRMM: avisos de cita no disponibles',err)}
  }
  return {...base,medical:medicals[0]||null,medicals,appointment,
    appointments:allAppointments,appointmentNotifications};
}
async function recoverMedicalDetailFastToLegacy(key,id){
  if(window.YEBENES_ENVIRONMENT!=='demo')return false;
  medicalFastLegacyContextKey=key;
  medicalListSerial++;medicalListInFlight=null;medicalListSnapshot=null;
  try{
    await loadRemoteClubData();
    await renderRemoteMedical({refresh:false});
    const fallback=remoteClubPlayers.find(v=>v.active&&v.id===id);
    if(!fallback)return false;
    showRemoteMedicalPlayerDetail(fallback);
    return true;
  }catch(err){console.error('RRMM: fallo tambien en lectura legacy',err);return false;}
}
function independentMedicalDetailStillCurrent(key,serial,row){
  return key===medicalListContextKey()&&serial===medicalDetailSerial&&
    activeClubViewId()==='medicalView'&&canUseIndependentMedicalList()&&
    (!row||row.isConnected);
}
async function openIndependentMedicalDetail(id,{refreshExisting=false}={}){
  const key=medicalListContextKey(),base=medicalListSnapshot?.key===key?
    medicalListSnapshot.rows.find(v=>v.id===id&&v.active):null;
  if(!base||!canUseIndependentMedicalList())return;
  const dialog=$('#medicalModal');
  if(dialog?.open&&!refreshExisting)return; // Never replace a modal with unsaved edits.
  const serial=++medicalDetailSerial;
  const row=refreshExisting?null:[...$$('#medicalTable .medical-row')].find(r=>r.dataset.id===id)||null;
  let loadingLabel=null;
  if(row){
    loadingLabel=document.createElement('span');loadingLabel.className='meta';
    loadingLabel.setAttribute('role','status');loadingLabel.textContent=' · Abriendo ficha…';
    row.querySelector('td')?.append(loadingLabel);row.setAttribute('aria-busy','true');
  }
  try{
    const detail=await fetchIndependentMedicalDetail(id,base);
    if(!independentMedicalDetailStillCurrent(key,serial,row))return;
    if(dialog?.open&&!refreshExisting)return;
    independentMedicalDetailTarget={key,id,value:detail};
    showRemoteMedicalPlayerDetail(detail);
  }catch(err){
    if(!independentMedicalDetailStillCurrent(key,serial,row))return;
    console.error('Detalle RRMM Supabase',err);
    if(await recoverMedicalDetailFastToLegacy(key,id))return;
    showAppMessage('No se pudo abrir la ficha médica. Cierra la pantalla y vuelve a intentarlo.');
  }finally{
    loadingLabel?.remove();row?.removeAttribute('aria-busy');
  }
}
function independentMedicalRowEligible(x,search,filter){
  const appt=!!x.appointment;
  const special=filter==='appointment_scheduled'?appt:filter==='appointment_pending'?(x.state.key==='soon'&&!appt):null;
  const quick=medicalQuickFilter==='all'||x.state.key===medicalQuickFilter||
    (medicalQuickFilter==='expired_or_missing'&&['expired','missing'].includes(x.state.key));
  return quick&&(!search||x.name.toLowerCase().includes(search))&&
    (filter==='all'||(special!==null?special:x.state.key===filter));
}
function independentMedicalRowHtml(x){
  const ap=x.appointment;
  const apHtml=ap?`<span class="appointment-badge scheduled">📅 ${esc(formatDateTime(ap.fecha_hora))}</span><div class="meta">${esc(ap.lugar||'')}</div>`:
    (x.state.key==='soon'?'<span class="appointment-badge pending">⚠ Cita pendiente</span>':'—');
  return `<tr class="medical-row" data-id="${esc(x.id)}" tabindex="0"><td><strong>${esc(x.name)}</strong></td><td>${esc(x.categoryName)}</td><td>${fmt(x.m?.date)}</td><td>${fmt(x.m?.expiry)}</td><td><span class="medical-badge ${x.state.key}">${esc(x.state.label)}</span></td><td>${apHtml}</td></tr>`;
}
function publishIndependentMedicalRows(rows){
  // A filter/page change invalidates every pending row click and its modal response.
  medicalDetailSerial++;
  const q=($('#medicalSearch')?.value||'').trim().toLowerCase(),f=$('#medicalFilter')?.value||'all';
  const source=rows.filter(v=>v.active).map(v=>{
    const m=v.medical?{date:v.medical.fecha_reconocimiento,expiry:v.medical.fecha_valido_hasta}:null;
    return {...v,m,state:remoteMedicalEvaluation(v)};
  });
  const filtered=source.filter(x=>independentMedicalRowEligible(x,q,f));
  const sortedRows=sportingListSort(filtered,v=>({category:v.categoryName,team:v.teamName,name:v.name,id:v.id}));
  const pageRows=pagedRows('medical',sortedRows);
  $('#medicalTable').innerHTML=pageRows.items.length?pageRows.items.map(independentMedicalRowHtml).join(''):
    '<tr><td colspan="6">No hay jugadores que coincidan con el filtro.</td></tr>';
  $$('.medical-row').forEach(r=>{
    r.onclick=()=>openIndependentMedicalDetail(r.dataset.id);
    r.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openIndependentMedicalDetail(r.dataset.id)}};
  });
  renderListPagination('medical',filtered.length,source.length,()=>renderRemoteMedical({refresh:false}));
  $('#medicalTotal').textContent=source.length;
  $('#medicalOk').textContent=source.filter(x=>x.state.key==='ok').length;
  $('#medicalSoon').textContent=source.filter(x=>x.state.key==='soon').length;
  $('#medicalExpired').textContent=source.filter(x=>['expired','missing'].includes(x.state.key)).length;
  updateQuickFilterUI();
}
async function renderIndependentMedical(options={}){
  const key=medicalListContextKey(),renderSerial=++medicalRenderSerial;
  try{
    if(options?.refresh!==false||medicalListSnapshot?.key!==key){
      const snap=await loadIndependentMedicalList();
      if(!snap)return;
      markListMetric('medical','remoteRefreshes');
    }
    if(key!==medicalListContextKey()||renderSerial!==medicalRenderSerial||!canUseIndependentMedicalList())return;
    if(activeClubViewId()!=='medicalView')return;
    const snap=medicalListSnapshot;
    if(!snap||snap.key!==key)return;
    markListMetric('medical','localRenders');
    publishIndependentMedicalRows(snap.rows);
  }catch(err){
    if(key!==medicalListContextKey()||renderSerial!==medicalRenderSerial||!canUseIndependentMedicalList())return;
    console.error('Carga RRMM independiente Supabase',err);
    if(window.YEBENES_ENVIRONMENT==='demo'){
      medicalFastLegacyContextKey=key;
      medicalListSerial++;medicalListInFlight=null;medicalListSnapshot=null;
      // Safe rollback in the same visit: the authorized legacy reader remains in use.
      await renderRemoteMedical({refresh:true});
      return;
    }
    $('#medicalTable').innerHTML='<tr><td colspan="6">No se pudieron cargar los reconocimientos. Vuelve a intentarlo.</td></tr>';
  }
}
async function renderRemoteMedical(options={}){
  if(canUseIndependentMedicalList())return renderIndependentMedical(options);
  if(!$('#medicalTable'))return;
  const refresh=options?.refresh!==false;
  try{
    if(refresh){await loadRemoteClubData();markListMetric('medical','remoteRefreshes')}
    markListMetric('medical','localRenders');
    const q=($('#medicalSearch')?.value||'').trim().toLowerCase(),f=$('#medicalFilter')?.value||'all';
    const source=remoteClubPlayers.filter(v=>v.active).map(v=>{const m=v.medical?{date:v.medical.fecha_reconocimiento,expiry:v.medical.fecha_valido_hasta}:null;return {...v,m,state:remoteMedicalEvaluation(v)}});
    const rows=source.filter(x=>{const appt=!!x.appointment;const special=f==='appointment_scheduled'?appt:f==='appointment_pending'?(x.state.key==='soon'&&!appt):null;const quick=medicalQuickFilter==='all'||x.state.key===medicalQuickFilter||(medicalQuickFilter==='expired_or_missing'&&['expired','missing'].includes(x.state.key));return quick&&(!q||x.name.toLowerCase().includes(q))&&(f==='all'||(special!==null?special:x.state.key===f))});
    const sortedRows=sportingListSort(rows,v=>({category:v.categoryName,team:v.teamName,name:v.name,id:v.id}));
    const pageRows=pagedRows('medical',sortedRows);
    $('#medicalTable').innerHTML=pageRows.items.length?pageRows.items.map(x=>{const ap=x.appointment;const apHtml=ap?`<span class="appointment-badge scheduled">📅 ${esc(formatDateTime(ap.fecha_hora))}</span><div class="meta">${esc(ap.lugar||'')}</div>`:(x.state.key==='soon'?'<span class="appointment-badge pending">⚠ Cita pendiente</span>':'—');return `<tr class="medical-row" data-id="${esc(x.id)}" tabindex="0"><td><strong>${esc(x.name)}</strong></td><td>${esc(x.categoryName)}</td><td>${fmt(x.m?.date)}</td><td>${fmt(x.m?.expiry)}</td><td><span class="medical-badge ${x.state.key}">${esc(x.state.label)}</span></td><td>${apHtml}</td></tr>`}).join(''):'<tr><td colspan="6">No hay jugadores que coincidan con el filtro.</td></tr>';
    $$('.medical-row').forEach(r=>{r.onclick=()=>openRemoteMedical(r.dataset.id);r.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openRemoteMedical(r.dataset.id)}}});
    renderListPagination('medical',rows.length,source.length,()=>renderRemoteMedical({refresh:false}));
    $('#medicalTotal').textContent=source.length;$('#medicalOk').textContent=source.filter(x=>x.state.key==='ok').length;$('#medicalSoon').textContent=source.filter(x=>x.state.key==='soon').length;$('#medicalExpired').textContent=source.filter(x=>['expired','missing'].includes(x.state.key)).length;updateQuickFilterUI();
  }catch(err){console.error('Carga RRMM Supabase',err);$('#medicalTable').innerHTML=`<tr><td colspan="5">No se pudieron cargar los reconocimientos: ${esc(err.message||err)}</td></tr>`}
}
let editingMedicalAppointment=false;
function localDateTimeInputValue(v){if(!v)return '';const d=new Date(v);if(Number.isNaN(d.getTime()))return '';const pad=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`}
function medicalAppointmentNotificationHtml(v){const rows=v?.appointmentNotifications||[];if(!v?.appointment)return '';if(!rows.length)return 'Notificación todavía no generada.';const sent=rows.filter(x=>x.estado==='enviado').length,pending=rows.filter(x=>x.estado==='pendiente').length,errors=rows.filter(x=>x.estado==='error').length;const parts=[];if(sent)parts.push(`✓ ${sent} ${sent===1?'notificación enviada':'notificaciones enviadas'}`);if(pending)parts.push(`⏳ ${pending} pendiente${pending===1?'':'s'}`);if(errors)parts.push(`⚠ ${errors} con error`);return parts.join(' · ')||'Notificaciones canceladas.'}
function appointmentIsPast(ap){return !!ap?.fecha_hora&&new Date(ap.fecha_hora)<new Date()}
function effectiveMedicalState(v){
  if(currentUser?.source==='supabase')return remoteMedicalEvaluation(v);
  const raw=v?.medical?{date:v.medical.fecha_reconocimiento,expiry:v.medical.fecha_valido_hasta}:null;
  if(v?.appointment?.estado==='programada'&&appointmentIsPast(v.appointment))return {key:'awaiting_result',label:'Pendiente de resultados',days:null,window:null};
  return medicalState(raw);
}
function renderMedicalRecognitionStatus(v){
  const box=$('#medicalRecognitionStatus');if(!box)return;
  const raw=v?.medical?{date:v.medical.fecha_reconocimiento,expiry:v.medical.fecha_valido_hasta}:null;
  const st=effectiveMedicalState(v);
  if(st.key==='awaiting_result'){
    const ap=v.appointment;
    box.innerHTML=`<div class="medical-status-card awaiting-result"><div><span class="meta">Estado actual</span><strong class="status ${medicalVisualClass(st)}">Pendiente de resultados</strong><p>${ap?.fecha_hora&&appointmentIsPast(ap)?`La cita estaba programada para ${esc(formatDateTime(ap.fecha_hora))}. `:''}${ap?'El resultado debe confirmarlo el Club desde la pestaña Cita RRMM.':'Hay un reconocimiento sin resultado confirmado.'}</p></div>${ap?'<button type="button" class="secondary small" id="jumpToMedicalAppointmentResult">Ver cita RRMM</button>':can('medical.manage')?'<button type="button" class="secondary small" id="openPendingMedicalRecognition">Revisar reconocimiento</button>':''}</div>`;
    $('#jumpToMedicalAppointmentResult')?.addEventListener('click',()=>setMedicalTab('appointment'));
    $('#openPendingMedicalRecognition')?.addEventListener('click',()=>showMedicalRecognitionEditor('direct'));return;
  }
  const needsAction=['soon','expired','missing','not_fit'].includes(st.key);
  box.innerHTML=`<div class="medical-status-card ${st.key}${st.window==='30'?' urgent':''}"><div><span class="meta">Estado actual</span><strong class="status ${medicalVisualClass(st)}">${esc(st.label)}</strong><p>${esc(st.key==='not_fit'?'Un reconocimiento no superado posterior invalida cualquier superado anterior.':medicalGuidance(st,raw?.expiry))}</p></div>${needsAction?'<button type="button" class="secondary small" id="jumpToMedicalAppointment">Programar cita RRMM</button>':''}</div>`;
  $('#jumpToMedicalAppointment')?.addEventListener('click',()=>setMedicalTab('appointment'));
}
// RRMM feedback lives outside the replaceable tab panels: ModalUI owns its rendering.
function showMedicalSaveFeedback({tone,title,message}){
  const feedback=$('#medicalSaveFeedback');
  if(!feedback)return;
  ModalUI.setStatus(feedback,{tone,title,message});
  feedback.hidden=false;
  const slot=$('#medicalFeedbackSlot');if(slot)slot.hidden=false;
}
function clearMedicalSaveFeedback(){
  const feedback=$('#medicalSaveFeedback');
  if(feedback){feedback.hidden=true;feedback.replaceChildren();}
  const slot=$('#medicalFeedbackSlot');if(slot)slot.hidden=true;
}
// Feedback belongs to one medical subject, not to the reused dialog.
// A refresh of that same subject must preserve a confirmed success message.
let medicalFeedbackSubjectKey=null;
function setMedicalFeedbackSubject(context,id){
  const key=`${context}:${String(id||'')}`;
  if(medicalFeedbackSubjectKey!==key)clearMedicalSaveFeedback();
  medicalFeedbackSubjectKey=key;
}
function resetMedicalFeedbackSubject(){
  medicalFeedbackSubjectKey=null;
  clearMedicalSaveFeedback();
}
// V291.31: one existing editor is reused for a direct entry or an appointment outcome.
// Confirmed results use the versioned RPC v2 (migration 114); no direct appointment mutation.
let medicalRecognitionEditorMode='closed';
// Suggest 18 months only when the field is empty or still has the previous suggestion.
function suggestMedicalExpiry(){
  const form=$('#medicalForm'),date=form?.elements.medicalDate,expiry=form?.elements.medicalExpiry;
  if(!date||!expiry||$('#medicalResult')?.value!=='superado'||!date.value)return;
  const proposed=addMonths(date.value,18);
  if(!proposed)return;
  const previous=expiry.dataset.suggestedExpiry||'';
  if(!expiry.value||expiry.value===previous)expiry.value=proposed;
  expiry.dataset.suggestedExpiry=proposed;
}
function medicalResultControls(){
  const editor=$('#medicalRecognitionEditor'),field=$('#medicalResultField');
  if(!editor)return;
  const result=$('#medicalResult')?.value||'',expiry=$('#medicalForm')?.elements.medicalExpiry;
  const expiryLabel=expiry?.closest('label');
  if(expiryLabel){expiryLabel.hidden=medicalRecognitionEditorMode!=='legacy'&&result==='no_superado';expiryLabel.style.display=expiryLabel.hidden?'none':'';}
  if(expiry)expiry.required=medicalRecognitionEditorMode!=='closed'&&result==='superado';
  if(medicalRecognitionEditorMode!=='closed')suggestMedicalExpiry();
  if(field){field.hidden=medicalRecognitionEditorMode==='legacy';field.style.display=field.hidden?'none':'';}
}
function showMedicalRecognitionEditor(mode='closed'){
  const editor=$('#medicalRecognitionEditor'),home=$('#medicalRecognitionPanel'),appt=$('#medicalAppointmentRecognitionEditor'),form=$('#medicalForm');
  if(!editor||!form)return;
  medicalRecognitionEditorMode=mode;
  // Reparent, do not clone: all canonical form inputs and handlers remain single-instance.
  const place=mode==='appointment'?appt:home;
  if(place&&editor.parentElement!==place)place.append(editor);
  editor.hidden=mode==='closed';
  if(appt)appt.hidden=mode!=='appointment';
  const create=$('#medicalRecognitionCreateActions');if(create){create.hidden=mode==='appointment'||currentUser?.source==='supabase'&&!can('medical.manage');create.style.display=create.hidden?'none':'';}
  if(mode==='legacy'){const title=$('#medicalRecognitionEditorTitle');if(title)title.textContent='Nuevo reconocimiento';}if(mode==='direct'||mode==='appointment'){
    form.elements.medicalDate.value='';form.elements.medicalExpiry.value='';form.elements.medicalExpiry.dataset.suggestedExpiry='';form.elements.medicalResult.value='';
    const v=currentRemoteMedicalTarget(),ap=v?.appointment;
    if(mode==='appointment'&&ap?.fecha_hora){
      const d=new Date(ap.fecha_hora);if(!Number.isNaN(d.getTime()))form.elements.medicalDate.value=localDateTimeInputValue(ap.fecha_hora).slice(0,10);
    }
    const title=$('#medicalRecognitionEditorTitle');if(title)title.textContent=mode==='appointment'?'Registrar resultado de la cita':'Añadir reconocimiento sin cita';
    const status=$('#medicalRecognitionWriteStatus');if(status)status.textContent='';
    clearMedicalSaveFeedback();
  }
  medicalResultControls();
}
function mayRegisterMedicalAppointmentResult(v){
  const ap=v?.appointment;if(!ap||ap.estado!=='programada'||!ap.fecha_hora||!can('medical.manage'))return false;
  // Allow the appointment day itself, but not a future day automatically.
  return localDateTimeInputValue(ap.fecha_hora).slice(0,10)<=isoToday();
}
function startMedicalAppointmentResult(){
  const v=currentRemoteMedicalTarget();if(!mayRegisterMedicalAppointmentResult(v))return;
  showMedicalRecognitionEditor('appointment');
  $('#medicalResult')?.focus();
}
function setMedicalAppointmentEditor(v,edit=false){
  showMedicalRecognitionEditor('closed');
  const f=$('#medicalForm'),ap=v?.appointment||null;editingMedicalAppointment=!!(ap&&edit);
  const editor=$('#medicalAppointmentEditor'),actions=$('#medicalAppointmentActions'),current=$('#medicalAppointmentCurrent'),cancelEdit=$('#cancelMedicalAppointmentEdit'),save=$('#saveMedicalAppointment');
  const appointmentHeading=$('#medicalAppointmentBox .eyebrow');
  if(ap&&!edit){
    const past=ap.estado==='programada'&&appointmentIsPast(ap);
    if(appointmentHeading)appointmentHeading.textContent=past?'Cita RRMM · pendiente de resultado':'Próxima cita RRMM';
    current.innerHTML=`<div class="appointment-summary"><strong>📅 ${esc(formatDateTime(ap.fecha_hora))}</strong><div>${esc(ap.lugar||'')}</div>${ap.direccion?`<div>${esc(ap.direccion)}</div>`:''}${ap.indicaciones?`<div class="meta">${esc(ap.indicaciones)}</div>`:''}${past?'<div class="meta appointment-pending-result">Pendiente de registrar el resultado del reconocimiento.</div>':''}</div>`;
    editor.hidden=true;actions.hidden=false;cancelEdit.hidden=true;
    const editButton=$('#editMedicalAppointment'),cancelButton=$('#cancelMedicalAppointment');
    if(editButton){editButton.textContent=past?'Reprogramar cita':'Modificar cita';editButton.dataset.reprogram=past?'1':'0'}
    if(cancelButton){cancelButton.textContent=past?'No asistió':'Cancelar cita';cancelButton.dataset.noShow=past?'1':'0'}
    const resultButton=$('#registerMedicalAppointmentResult');
    if(resultButton){resultButton.hidden=!mayRegisterMedicalAppointmentResult(v);resultButton.style.display=resultButton.hidden?'none':'';}
  }else{
    if(appointmentHeading)appointmentHeading.textContent='Próxima cita RRMM';
    current.innerHTML=ap?'<div class="meta">Editando la cita programada.</div>':'<div class="meta">Sin cita programada.</div>';
    editor.hidden=false;actions.hidden=true;cancelEdit.hidden=!ap;
    const resultButton=$('#registerMedicalAppointmentResult');if(resultButton){resultButton.hidden=true;resultButton.style.display='none';}
    f.elements.appointmentDateTime.value=ap?localDateTimeInputValue(ap.fecha_hora):'';
    f.elements.appointmentPlace.value=ap?.lugar||'';f.elements.appointmentAddress.value=ap?.direccion||'';f.elements.appointmentNotes.value=ap?.indicaciones||'';
    save.textContent=ap?'Guardar cambios y preparar aviso':'Guardar y preparar aviso';
  }
  $('#medicalAppointmentNotification').textContent=medicalAppointmentNotificationHtml(v);
}
function currentRemoteMedicalTarget(){
  if(selectedMedicalContext==='coach')return coaches.find(x=>x.id===selectedMedicalCoachId);
  const detail=independentMedicalDetailTarget;
  if(canUseIndependentMedicalList()&&detail?.key===medicalListContextKey()&&
    detail.id===selectedMedicalPlayerId)return detail.value;
  return fichasDetailFor(selectedMedicalPlayerId)||remoteClubPlayers.find(x=>x.id===selectedMedicalPlayerId);
}
async function openRemoteMedical(id){
  const v=fichasDetailFor(id)||remoteClubPlayers.find(x=>x.id===id);if(!v)return;
  independentMedicalDetailTarget=null;
  showRemoteMedicalPlayerDetail(v);
}
function showRemoteMedicalPlayerDetail(v){
  setMedicalFeedbackSubject('player',v.id);
  selectedMedicalContext='player';selectedMedicalCoachId=null;selectedMedicalPlayerId=v.id;selectedMedicalPersonId=v.personId;
  $('#medicalPlayerName').textContent=v.name;$('#medicalPlayerMeta').textContent=v.categoryName;
  const f=$('#medicalForm'),m=v.medical;f.elements.medicalDate.value=m?.fecha_reconocimiento||'';f.elements.medicalExpiry.value=m?.fecha_valido_hasta||'';f.elements.medicalResult.value=m?.resultado||'';
  renderMedicalRecognitionStatus(v);
  setMedicalAppointmentEditor(v,false);
  const hist=(v.medicals||[]).slice().sort((a,b)=>String(b.fecha_reconocimiento||'').localeCompare(String(a.fecha_reconocimiento||'')));
  $('#medicalHistory').innerHTML=hist.length?hist.map(x=>`<div class="history-item"><strong>${fmt(x.fecha_reconocimiento)} → ${fmt(x.fecha_valido_hasta)}</strong><span>${x.resultado==='superado'?'Superado':x.resultado==='no_superado'?'No superado':'Pendiente de resultado'}${x.centro_medico?' · '+esc(x.centro_medico):''}</span></div>`).join(''):'<div class="meta">Sin reconocimientos anteriores.</div>';
  const dateInput=f.elements.medicalDate,expiryInput=f.elements.medicalExpiry;if(dateInput&&!dateInput.dataset.v83Bound){dateInput.dataset.v83Bound='1';dateInput.addEventListener('change',suggestMedicalExpiry)}
  showMedicalRecognitionEditor('closed');setMedicalTab('recognition');if(!$('#medicalModal').open)$('#medicalModal').showModal();
}
async function openRemoteCoachMedical(id){
  await loadSupabaseCoaches();
  const c=coaches.find(x=>x.id===id);if(!c)return;setMedicalFeedbackSubject('coach',id);selectedMedicalContext='coach';selectedMedicalCoachId=id;selectedMedicalPlayerId=c.playerId||null;selectedMedicalPersonId=c.personId;
  $('#medicalPlayerName').textContent=c.name;$('#medicalPlayerMeta').textContent='Entrenador';
  const f=$('#medicalForm'),m=c.medical;f.elements.medicalDate.value=m?.fecha_reconocimiento||'';f.elements.medicalExpiry.value=m?.fecha_valido_hasta||'';f.elements.medicalResult.value=m?.resultado||'';
  renderMedicalRecognitionStatus(c);setMedicalAppointmentEditor(c,false);
  const hist=(c.medicals||[]).slice().sort((a,b)=>String(b.fecha_reconocimiento||'').localeCompare(String(a.fecha_reconocimiento||'')));
  $('#medicalHistory').innerHTML=hist.length?hist.map(x=>`<div class="history-item"><strong>${fmt(x.fecha_reconocimiento)} → ${fmt(x.fecha_valido_hasta)}</strong><span>${x.resultado==='superado'?'Superado':x.resultado==='no_superado'?'No superado':'Pendiente de resultado'}${x.centro_medico?' · '+esc(x.centro_medico):''}</span></div>`).join(''):'<div class="meta">Sin reconocimientos anteriores.</div>';
  showMedicalRecognitionEditor('closed');setMedicalTab('recognition');$('#medicalModal').showModal();
}
async function refreshRemoteMedicalContext(){
  const independent=canUseIndependentMedicalList()&&selectedMedicalContext==='player';
  const id=selectedMedicalPlayerId;
  await renderRemoteMedical();
  await loadSupabaseCoaches();renderCoaches();
  if(independent){
    if($('#medicalModal')?.open&&id)return openIndependentMedicalDetail(id,{refreshExisting:true});
    return;
  }
  if(selectedMedicalContext==='coach'&&selectedMedicalCoachId)return openRemoteCoachMedical(selectedMedicalCoachId);
  if(selectedMedicalPlayerId)return openRemoteMedical(selectedMedicalPlayerId);
}
function medicalWriteRefreshWarning(action,err){
  // The backend already committed; never invite a second RPC on refresh failure.
  console.warn('RRMM: '+action+' confirmed but refresh failed',err);
  medicalListSnapshot=null;
  showAppMessage(action+' confirmada en el servidor, pero no se pudo actualizar la pantalla. Cierra y vuelve a abrir RRMM antes de actuar de nuevo.');
}
async function saveRemoteMedicalAppointment(){
  if(!can('medical.manage'))return;
  const button=$('#saveMedicalAppointment');
  if(button?.disabled)return;
  const f=$('#medicalForm');
  const dt=f.elements.appointmentDateTime.value,place=f.elements.appointmentPlace.value.trim(),address=f.elements.appointmentAddress.value.trim(),notes=f.elements.appointmentNotes.value.trim();
  if(!dt||!place){showAppMessage('Indica fecha/hora y lugar de la cita.');return}
  const previousText=button?.textContent||'Guardar y preparar aviso';
  if(button){button.disabled=true;button.textContent='Guardando cita…';button.setAttribute('aria-busy','true')}
  let confirmed=false;
  try{
    const v=currentRemoteMedicalTarget(),ap=v?.appointment;
    const reprogram=!!(ap&&editingMedicalAppointment&&appointmentIsPast(ap));const fn=ap&&editingMedicalAppointment&&!reprogram?'modificar_cita_rrmm':'programar_cita_rrmm_persona';
    const args=fn==='modificar_cita_rrmm'?{p_cita_id:ap.id,p_fecha_hora:new Date(dt).toISOString(),p_lugar:place,p_direccion:address||null,p_indicaciones:notes||null}:{p_persona_id:selectedMedicalPersonId,p_fecha_hora:new Date(dt).toISOString(),p_lugar:place,p_direccion:address||null,p_indicaciones:notes||null};
    const {error}=await sb.rpc(fn,args);if(error)throw error;
    confirmed=true;
    await refreshRemoteMedicalContext();await renderRemoteFamily?.();
    showAppMessage('Cita guardada. Los avisos aplicables se procesarán automáticamente.');
  }catch(err){
    if(confirmed)medicalWriteRefreshWarning('Cita guardada',err);
    else showAppMessage(`No se ha podido guardar la cita: ${err.message||err}`);
  }finally{
    const b=$('#saveMedicalAppointment');
    if(b){b.disabled=false;b.removeAttribute('aria-busy');if(b.textContent==='Guardando cita…')b.textContent=previousText}
  }
}
async function cancelRemoteMedicalAppointment(){
  if(!can('medical.manage'))return;
  const button=$('#cancelMedicalAppointment');if(button?.disabled)return;
  const v=currentRemoteMedicalTarget(),ap=v?.appointment;if(!ap)return;const noShow=ap.estado==='programada'&&appointmentIsPast(ap);if(!await showAppConfirm({message:noShow?'¿Marcar que no asistió a esta cita? Se conservará en el histórico.':'¿Cancelar esta cita? Se conservará en el histórico y se preparará un aviso de cancelación.',tone:'warning'}))return;
  const previousText=button?.textContent||'Cancelar cita';if(button){button.disabled=true;button.textContent='Cancelando…';button.setAttribute('aria-busy','true')}
  let confirmed=false;
  try{
    const {error}=await sb.rpc(noShow?'marcar_no_asiste_cita_rrmm':'cancelar_cita_rrmm',{p_cita_id:ap.id});
    if(error)throw error;
    confirmed=true;
    await refreshRemoteMedicalContext();await renderRemoteFamily?.();
  }catch(err){
    if(confirmed)medicalWriteRefreshWarning('Cancelación de cita',err);
    else showAppMessage(`No se ha podido cancelar la cita: ${err.message||err}`);
  }finally{
    const b=$('#cancelMedicalAppointment');
    if(b){b.disabled=false;b.removeAttribute('aria-busy');if(b.textContent==='Cancelando…')b.textContent=previousText}
  }
}

async function refreshRemoteMedicalAfterWrite(){
  const t0=performance.now();
  const id=selectedMedicalPlayerId;
  if(selectedMedicalContext==='coach'){
    await loadSupabaseCoaches();renderCoaches();
    const c=coaches.find(x=>x.id===selectedMedicalCoachId);
    if(c&&$('#medicalModal')?.open){
      const history=await sb.from('reconocimientos_medicos')
        .select('id,jugador_id,persona_id,fecha_reconocimiento,fecha_valido_hasta,resultado,fecha_validacion_rffm,centro_medico')
        .eq('persona_id',selectedMedicalPersonId).order('fecha_reconocimiento',{ascending:false});
      if(history.error)throw history.error;
      c.medicals=history.data||[];c.medical=c.medicals[0]||null;
      // Do not call openRemoteCoachMedical: that repeats a full coaches reload.
      showRemoteMedicalCoachDetailAfterWrite(c);
    }
    console.info('[PERF01A] medical-write refresh ms',Math.round(performance.now()-t0),'scope=coach');
    return;
  }
  // PERF-01A: refresh only this player's medical relations, never a global Club/Fichas
  // snapshot. Global snapshots can retain the old programmed appointment after RPC v2.
  const contextKey=medicalListContextKey(),personId=selectedMedicalPersonId;
  const base=currentRemoteMedicalTarget();
  if(!base||base.id!==id||base.personId!==personId)throw new Error('La ficha médica ha cambiado durante el guardado.');
  const detail=await fetchIndependentMedicalDetail(id,base);
  if(contextKey!==medicalListContextKey()||selectedMedicalContext!=='player'||
      selectedMedicalPlayerId!==id||selectedMedicalPersonId!==personId||!$('#medicalModal')?.open){
    throw new Error('El contexto de la ficha cambió durante el refresco.');
  }
  // Update existing in-memory consumers without replacing or reloading other domains.
  // A frozen independent list row must be replaced, not mutated.
  for(const v of [remoteClubPlayers.find(x=>x.id===id),fichasDetailFor(id)]){
    if(v&&!Object.isFrozen(v)){
      v.medicals=detail.medicals;v.medical=detail.medical;
      v.appointment=detail.appointment;v.appointments=detail.appointments;
      v.appointmentNotifications=detail.appointmentNotifications;
    }
  }
  if(independentMedicalDetailTarget?.id===id&&independentMedicalDetailTarget.key===contextKey){
    independentMedicalDetailTarget={key:contextKey,id,value:detail};
  }
  if(medicalListSnapshot?.key===contextKey){
    medicalListSnapshot={key:contextKey,rows:Object.freeze(medicalListSnapshot.rows.map(v=>
      v.id===id?Object.freeze({...v,medical:detail.medical,medicals:detail.medicals,appointment:detail.appointment}):v))};
    if(activeClubViewId()==='medicalView')publishIndependentMedicalRows(medicalListSnapshot.rows);
  }
  if(canUseFastFichas())fichasDetailStale=true;
  // Render the exact authoritative response; never redraw from a stale Fichas row.
  showRemoteMedicalPlayerDetail(detail);
  console.info('[PERF01A] medical-write refresh ms',Math.round(performance.now()-t0),'scope=player-targeted');
}
function showRemoteMedicalCoachDetailAfterWrite(c){
  const f=$('#medicalForm'),m=c.medical;
  f.elements.medicalDate.value=m?.fecha_reconocimiento||'';
  f.elements.medicalExpiry.value=m?.fecha_valido_hasta||'';
  f.elements.medicalResult.value=m?.resultado||'';
  renderMedicalRecognitionStatus(c);
  $('#medicalHistory').innerHTML=(c.medicals||[]).map(x=>`<div class="history-item"><strong>${fmt(x.fecha_reconocimiento)} → ${fmt(x.fecha_valido_hasta)}</strong><span>${esc(x.resultado==='superado'?'Superado':x.resultado==='no_superado'?'No superado':'Pendiente de resultados')}</span></div>`).join('')||'<div class="meta">Sin reconocimientos anteriores.</div>';
}
async function saveRemoteMedical(form){
  if(!can('medical.manage')||!['direct','appointment'].includes(medicalRecognitionEditorMode))return;
  const fd=new FormData(form),date=String(fd.get('medicalDate')||''),expiry=String(fd.get('medicalExpiry')||''),result=String(fd.get('medicalResult')||'');
  const status=$('#medicalRecognitionWriteStatus');
  const fail=message=>{if(status)ModalUI.setStatus(status,{tone:'danger',title:'No se ha podido confirmar',message});};
  if(!date||!['superado','no_superado'].includes(result)){fail('Indica la fecha y selecciona expresamente Superado o No superado.');return}
  if(date>isoToday()){fail('No se puede confirmar un reconocimiento futuro.');return}
  if(result==='superado'&&!expiry){fail('Indica la fecha oficial de caducidad.');return}
  const calculated=result==='no_superado'?date:expiry;
  if(calculated<date){fail('La fecha de validez no puede ser anterior a la fecha del reconocimiento.');return}
  const target=currentRemoteMedicalTarget();
  if(medicalRecognitionEditorMode==='appointment'&&!mayRegisterMedicalAppointmentResult(target)){
    fail('La cita ya no admite registrar un resultado desde esta operación.');return;
  }
  // A confirmed episode is immutable from this UX. Do not silently change its outcome.
  const sameDate=(target?.medicals||[]).filter(m=>m.fecha_reconocimiento===date);
  if(sameDate.some(m=>['superado','no_superado'].includes(m.resultado))){
    fail('Ya existe un reconocimiento confirmado para esta fecha. Revisa el histórico; no se sobrescribe.');return;
  }
  const button=$('#saveMedicalRecognition');if(button?.disabled)return;
  ModalUI.setBusy($('#medicalRecognitionEditor'),true,{label:'Confirmando…'});
  let confirmed=false;
  try{
    // Migration 114: one server-side transaction creates the confirmed episode and
    // reconciles eligible earlier appointments after confirmation.
    const appointmentId=medicalRecognitionEditorMode==='appointment'?target?.appointment?.id:null;
    const {error}=await sb.rpc('perf01a_registrar_reconocimiento_rrmm_v2',{
      p_persona_id:selectedMedicalPersonId,p_jugador_id:selectedMedicalContext==='coach'?null:selectedMedicalPlayerId||null,
      p_cita_id:appointmentId||null,p_fecha:date,p_valido_hasta:calculated,p_resultado:result
    });
    if(error)throw error;
    confirmed=true;
    await refreshRemoteMedicalAfterWrite();
    showMedicalRecognitionEditor('closed');
    // The targeted refresh already updated the open modal and its related caches.
    // Do not invoke the global Club/Coaches loaders: they can redraw stale rows.
    setMedicalTab('recognition');
    showMedicalSaveFeedback({
      tone:'success',title:'Reconocimiento registrado correctamente',
      message:`Resultado: ${result==='superado'?'Superado':'No superado'}. Fecha: ${fmt(date)}.`
    });
    $('#medicalRecognitionPanel')?.scrollTo({top:0,behavior:'instant'});
    await showAppConfirm({eyebrow:'RECONOCIMIENTO MÉDICO',title:'Reconocimiento registrado correctamente',message:`Resultado: ${result==='superado'?'Superado':'No superado'}. Fecha: ${fmt(date)}.`,confirmLabel:'Aceptar',mode:'info'});
  }catch(err){
    if(confirmed){
      // Never suggest a retry of the RPC after a confirmed write: that can duplicate an episode.
      showMedicalRecognitionEditor('closed');
      setMedicalTab('recognition');
      showMedicalSaveFeedback({
        tone:'warning',title:'Reconocimiento guardado',
        message:'El registro se ha confirmado, pero no se ha podido actualizar la vista. Cierra y vuelve a abrir la ficha para consultar el estado.'
      });
      $('#medicalRecognitionPanel')?.scrollTo({top:0,behavior:'instant'});
      console.warn('RRMM: saved but refresh failed',err);
    }else fail(String(err.message||err));
  }
  finally{ModalUI.setBusy($('#medicalRecognitionEditor'),false)}
}
function remoteMedicalIsValid(v){return remoteMedicalEvaluation(v).apto===true}
function validateRemoteFederationGate(v,targetState){
  if(targetState==='documentacion_validada'&&!(v.requirements?.length&&v.requirements.filter(r=>r.obligatorio).every(r=>r.estado==='validado')))return 'Valida todos los requisitos documentales obligatorios antes de marcar la documentación como validada.';
  if(!['lista_para_federar','ficha_tramitada'].includes(targetState))return null;
  const r=remoteFederationReadiness(v);
  if(!r.checks.find(x=>x.key==='data')?.ok)return 'Los datos personales deben estar validados por el club.';
  if(!r.checks.find(x=>x.key==='team')?.ok)return 'Asigna primero un equipo al jugador.';
  if(!r.checks.find(x=>x.key==='docs')?.ok)return 'Falta validar documentación obligatoria de la RFFM.';
  if(!r.checks.find(x=>x.key==='payment')?.ok)return 'La inscripción debe estar pagada al 100% o tener un fraccionamiento Cluber validado por el club.';
  return null;
}
function renderMedical(){if(currentUser?.source==='supabase')return renderRemoteMedical({refresh:canUseIndependentMedicalList()?true:!remoteClubPlayers.length});if(!$('#medicalTable'))return;const q=($('#medicalSearch')?.value||'').trim().toLowerCase(),f=$('#medicalFilter')?.value||'all';const source=players.filter(p=>p.active!==false&&inscriptionFor(p.id)).map(p=>({p,i:inscriptionFor(p.id),m:latestMedical(p.id)})).map(x=>({...x,state:medicalState(x.m)}));const rows=source.filter(x=>{const quick=medicalQuickFilter==='all'||x.state.key===medicalQuickFilter||(medicalQuickFilter==='expired_or_missing'&&['expired','missing'].includes(x.state.key));return quick&&(!q||x.p.name.toLowerCase().includes(q))&&(f==='all'||x.state.key===f)});
  const sortedRows=sportingListSort(rows,x=>({category:categoryName(x.i.categoryId),team:teamName(activeTeamAssignment(x.p.id,x.i.seasonId)?.teamId),name:x.p.name,id:x.p.id}));
  $('#medicalTable').innerHTML=sortedRows.length?sortedRows.map(x=>`<tr class="medical-row" data-id="${esc(x.p.id)}" tabindex="0"><td><strong>${esc(x.p.name)}</strong></td><td>${esc(categoryName(x.i.categoryId))}</td><td>${fmt(x.m?.date)}</td><td>${fmt(x.m?.expiry)}</td><td><span class="medical-badge ${x.state.key}">${esc(x.state.label)}</span></td></tr>`).join(''):'<tr><td colspan="5">No hay jugadores que coincidan con el filtro.</td></tr>';$$('.medical-row').forEach(r=>{r.onclick=()=>openMedical(r.dataset.id);r.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openMedical(r.dataset.id)}}});$('#medicalTotal').textContent=source.length;$('#medicalOk').textContent=source.filter(x=>x.state.key==='ok').length;$('#medicalSoon').textContent=source.filter(x=>x.state.key==='soon').length;$('#medicalExpired').textContent=source.filter(x=>['expired','missing'].includes(x.state.key)).length;updateQuickFilterUI()}
function openMedical(id){if(currentUser?.source==='supabase')return openRemoteMedical(id);setMedicalFeedbackSubject('legacy',id);selectedMedicalPlayerId=id;const p=players.find(x=>x.id===id),m=latestMedical(id);if(!p)return;showMedicalRecognitionEditor('legacy');if($('#medicalResultField'))$('#medicalResultField').hidden=true;$('#medicalPlayerName').textContent=p.name;$('#medicalPlayerMeta').textContent=categoryName(inscriptionFor(id)?.categoryId);const f=$('#medicalForm');f.elements.medicalDate.value=m?.date||'';f.elements.medicalExpiry.value=m?.expiry||'';renderMedicalRecognitionStatus({medical:m?{fecha_reconocimiento:m.date,fecha_valido_hasta:m.expiry}:null});$('#medicalHistory').innerHTML=medicals.filter(x=>x.playerId===id).sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(x=>`<div class="history-item"><strong>${fmt(x.date)} → ${fmt(x.expiry)}</strong><span>Validez registrada${x.validatedAt?' · validado '+fmt(x.validatedAt):''}</span></div>`).join('')||'<div class="meta">Sin reconocimientos anteriores.</div>';setMedicalTab('recognition');$('#medicalModal').showModal()}

function assignmentState(a,when=isoToday()){if(a.startDate&&when<a.startDate)return'upcoming';if(a.endDate&&when>a.endDate)return'finished';return'active'}
function assignmentStateLabel(s){return s==='upcoming'?'Próxima':s==='finished'?'Finalizada':'Activa'}
function assignmentStateClass(s){return s==='active'?'complete':s==='upcoming'?'pending':'returned'}
function renderAssignmentList(target,arr,cls){const e=$(target);if(!e)return;e.innerHTML=arr.length?arr.map((a,i)=>`<div class="assignment-card"><div><strong>${esc(coachTeamName(a.teamId))}</strong><div class="meta">${esc(coachRoleLabel(a.coachRole))} · ${fmt(a.startDate)} → ${fmt(a.endDate)}</div></div><span class="status ${assignmentStateClass(assignmentState(a))}">${assignmentStateLabel(assignmentState(a))}</span><button type="button" class="secondary tiny ${cls}" data-index="${i}">Quitar</button></div>`).join(''):'<div class="meta">Todavía no hay equipos asignados.</div>'}
function fillAssignmentTeamSelect(id){const s=$(id);if(!s)return;const source=dbStructureLoaded?sortTeamsByCategoryAge(dbSeasonTeams(),true):sortTeamsByCategoryAge(currentSeasonTeams(),false);s.innerHTML='<option value="">Seleccionar equipo</option>'+source.filter(t=>t.active).map(t=>`<option value="${esc(t.id)}">${esc(t.name)} · ${esc(dbStructureLoaded?dbCategoryName(t.categoryId):categoryName(t.categoryId))}</option>`).join('')}
function addAssignmentFrom(prefix,target,render){const team=$(`#${prefix}Team`).value,role=$(`#${prefix}Role`).value,startDate=$(`#${prefix}Start`).value,endDate=$(`#${prefix}End`).value;if(!team||!startDate){showAppMessage('Selecciona equipo y completa la fecha de inicio.');return false}if(endDate&&endDate<startDate){showAppMessage('La fecha de fin no puede ser anterior al inicio.');return false}const newEnd=endDate||'9999-12-31';if(target.some(a=>{const aEnd=a.endDate||'9999-12-31';return a.teamId===team&&!(newEnd<a.startDate||startDate>aEnd)})){showAppMessage('Ya existe una asignación solapada para ese equipo.');return false}target.push({teamId:team,coachRole:role,startDate,endDate:endDate||''});render();return true}
async function loadAndRenderCoachesView(){
  if(currentUser?.source==='supabase'&&!dbCoachesLoaded){
    const table=$('#coachesTable');
    if(table)table.innerHTML='<tr><td colspan="4"><div class="info-card">Cargando entrenadores…</div></td></tr>';
    try{await loadSupabaseCoaches();markListMetric('coaches','remoteRefreshes')}
    catch(err){
      console.error('Carga de entrenadores',err);
      coaches=[];
      const out=$('#coachesTable');
      if(out)out.innerHTML=`<tr><td colspan="4"><div class="info-card"><strong>No se han podido cargar los entrenadores.</strong><br><span>${esc(String(err?.message||err))}</span></div></td></tr>`;
      return false;
    }
  }
  renderCoaches();return true;
}
function renderCoaches(){
  if(currentUser?.source==='supabase'&&!dbCoachesLoaded){
    const out=$('#coachesTable');
    if(out)out.innerHTML='<tr><td colspan="4"><div class="info-card">Cargando entrenadores…</div></td></tr>';
    return;
  }
  if(!$('#coachesTable'))return;markListMetric('coaches','localRenders');
  const remote=dbStructureLoaded;
  const teamSource=remote?sortTeamsByCategoryAge(dbSeasonTeams(),true):sortTeamsByCategoryAge(currentSeasonTeams(),false);
  const catSource=remote?dbCategories:categories;
  const teamSel=$('#coachTeamFilter'),catSel=$('#coachCategoryFilter');const tv=teamSel?.value||'all',cv=catSel?.value||'all';
  if(teamSel){teamSel.innerHTML='<option value="all">Todos los equipos</option>'+teamSource.filter(t=>t.active).map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('');if([...teamSel.options].some(o=>o.value===tv))teamSel.value=tv}
  if(catSel){catSel.innerHTML='<option value="all">Todas las categorías</option>'+catSource.filter(c=>c.active).map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');if([...catSel.options].some(o=>o.value===cv))catSel.value=cv}
  const q=String($('#coachSearch')?.value||'').trim().toLowerCase();
  const cf=catSel?.value||'all',tf=teamSel?.value||'all',rf=$('#coachRoleFilter')?.value||'all',mf=$('#coachMedicalFilter')?.value||'all',df=$('#coachDelegateFilter')?.value||'all',lf=$('#coachLicenseFilter')?.value||'all',bf=$('#coachBenchFilter')?.value||'all',pf=$('#coachPlayerFilter')?.value||'all',sf=$('#coachStatusFilter')?.value||'all';
  const rows=coaches.filter(c=>{const aa=c.assignments||[],searchText=[c.name,c.email,...aa.map(a=>coachTeamName(a.teamId)),...(c.formations||[]).map(coachFormationLabel),...(c.licenses||[]).map(x=>x.tipo)].join(' ').toLowerCase();const delegateMatch=df==='all'||(df==='yes'&&c.delegateCourse)||(df==='progress'&&c.delegateInProgress)||(df==='no'&&!c.delegateCourse&&!c.delegateInProgress);const med=c.medicalState?.key||'missing';return(!q||searchText.includes(q))&&(cf==='all'||aa.some(a=>coachTeamCategoryId(a.teamId)===cf))&&(tf==='all'||aa.some(a=>a.teamId===tf))&&(rf==='all'||aa.some(a=>a.coachRole===rf))&&(mf==='all'||med===mf)&&delegateMatch&&(lf==='all'||(lf==='yes')===!!c.hasLicense)&&(bf==='all'||c.benchState===bf)&&(pf==='all'||(pf==='yes')===!!c.isPlayer)&&(sf==='all'||c.seasonState===sf)});
  const pageRows=pagedRows('coaches',rows);
  $('#coachesTable').innerHTML=pageRows.items.length?pageRows.items.map(c=>{
    const activeAssignments=(c.assignments||[]).filter(a=>assignmentState(a)!=='finished');
    const ah=activeAssignments.map(a=>`<span class="coach-team-summary"><strong>${esc(coachTeamName(a.teamId))}</strong><span>${esc(coachRoleLabel(a.coachRole))}</span></span>`).join('')||'<span class="meta">Sin asignación actual</span>';
    const med=c.medicalState||{key:'missing',label:'Sin RRMM'},medClass=medicalVisualClass(med);
    const stateLabel=c.seasonState==='activo'?'Activo':c.seasonState==='sin_asignacion'?'Sin asignación':'Baja',stateClass=c.seasonState==='activo'?'complete':c.seasonState==='sin_asignacion'?'pending':'returned';
    const availability=c.seasonState==='sin_asignacion'?'Disponibilidad no requerida':c.availabilityConfirmed?`Disponibilidad confirmada${c.availabilityConfirmedAt?' · '+fmt(String(c.availabilityConfirmedAt).slice(0,10)):''}`:'Disponibilidad pendiente';
    const delegate=c.delegateCourse?'Delegado ✓':c.delegateInProgress?'Delegado en curso':'Sin Delegado';
    return `<tr class="coach-row" data-id="${esc(c.id)}" tabindex="0"><td><strong>${esc(c.name)}</strong><div class="meta">${esc(c.email||'Sin correo')}${c.isPlayer?' · Jugador + entrenador':''}</div>${coachMinorConsentBadge(c)}</td><td><div class="coach-team-list">${ah}</div></td><td><div class="coach-indicators"><span class="status ${medClass}">RRMM · ${esc(med.label)}</span><span class="status ${coachBenchClass(c)}">Banquillo · ${esc(coachBenchLabel(c))}</span><span class="coach-mini-indicator">${esc(delegate)}</span>${c.hasLicense?'<span class="coach-mini-indicator">Licencia RFFM ✓</span>':''}</div></td><td><span class="status ${stateClass}">${esc(stateLabel)}</span><div class="meta">${esc(availability)}</div></td></tr>`
  }).join(''):'<tr><td colspan="4">No hay entrenadores que coincidan con los filtros.</td></tr>';
  $$('.coach-row').forEach(r=>{r.onclick=()=>openCoachForEdit(r.dataset.id);r.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openCoachForEdit(r.dataset.id)}}});
  renderListPagination('coaches',rows.length,coaches.length,renderCoaches);
  const op=coaches.filter(c=>c.seasonState!=='baja'),set=(id,v)=>{const el=$(id);if(el)el.textContent=String(v)};
  set('#coachStatActive',op.filter(c=>c.seasonState==='activo').length);set('#coachStatMedical',op.filter(c=>['expired','missing'].includes(c.medicalState?.key||'missing')).length);set('#coachStatDelegate',op.filter(c=>!c.delegateCourse).length);set('#coachStatLicense',op.filter(c=>!c.hasLicense).length);set('#coachStatConsent',op.filter(c=>c.isMinor&&c.minorConsentStatus!=='aceptada').length);
}
function renderCoachNormalizedSummary(c){
  const el=$('#coachNormalizedSummary');if(!el)return;
  if(!c){el.innerHTML='<div class="info-card"><strong>Formación y licencias</strong><p>Guarda primero el entrenador. Después podrás completar la información normalizada de formación, licencias RFFM, RRMM y disponibilidad.</p></div>';return}
  const forms=(c.formations||[]).map(f=>`<div class="relation-line"><strong>${esc(coachFormationLabel(f))}</strong><span>${esc(f.estado||'')} · ${esc(f.verificacion_estado||'pendiente')}</span></div>`).join('')||'<div class="meta">Sin formaciones registradas.</div>';
  const licenses=(c.licenses||[]).map(l=>`<div class="relation-line"><strong>Licencia ${esc(l.tipo)}</strong><span>${l.verificacion_estado==='verificada'?'Verificada':'Pendiente'}${l.fecha_caducidad?' · hasta '+fmt(l.fecha_caducidad):''}${l.estado_excepcional?' · '+esc(l.estado_excepcional):''}</span></div>`).join('')||'<div class="meta">Sin licencias RFFM registradas para la temporada activa.</div>';
  el.innerHTML=`<section class="person-admin-card"><span class="eyebrow dark">Formación y titulaciones</span>${forms}</section><section class="person-admin-card"><span class="eyebrow dark">Licencias RFFM · temporada activa</span>${licenses}</section><section class="person-admin-card"><span class="eyebrow dark">Conclusión automática</span><div class="relation-line"><strong>Banquillo</strong><span class="status ${coachBenchClass(c)}">${esc(coachBenchLabel(c))}</span></div><p class="meta bench-reason">${esc(coachBenchReason(c))}</p></section>`;
}

const COACH_DAY_NAMES=['','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
function coachAvailabilityLimits(day){return day<=5?{open:'16:00',close:'00:00'}:{open:'08:00',close:'00:00'}}
function minutesOfTime(v,{end=false}={}){if(!v)return null;const x=String(v).slice(0,5);if(end&&x==='00:00')return 1440;const [h,m]=x.split(':').map(Number);return Number.isFinite(h)&&Number.isFinite(m)?h*60+m:null}
function coachTimeOptions(day,{includeMidnight=true}={}){const lim=coachAvailabilityLimits(day),start=minutesOfTime(lim.open),out=[];for(let m=start;m<1440;m+=30){const h=String(Math.floor(m/60)).padStart(2,'0'),mm=String(m%60).padStart(2,'0');out.push(`${h}:${mm}`)}if(includeMidnight)out.push('00:00');return out}
function coachAvailabilityDraft(c){const rows=new Map((c?.availability||[]).map(x=>[Number(x.dia_semana),x]));return Array.from({length:7},(_,i)=>{const day=i+1,r=rows.get(day);return{day,tipo:r?.tipo||'',hora_desde:r?.hora_desde?String(r.hora_desde).slice(0,5):'',hora_hasta:r?.hora_hasta?String(r.hora_hasta).slice(0,5):''}})}
function coachAvailabilityLabel(r){if(!r?.tipo)return'Sin indicar';if(r.tipo==='no_disponible')return'No disponible';if(r.tipo==='todo_dia')return'Todo el horario del club';if(r.tipo==='desde')return`Desde ${r.hora_desde||'—'} hasta cierre`;if(r.tipo==='franja')return`${r.hora_desde||'—'}–${r.hora_hasta||'—'}`;return r.tipo}
function coachAvailabilityScheduleCount(c){const teams=new Set((c?.assignments||[]).filter(a=>assignmentState(a)==='active').map(a=>a.teamId));return dbTeamSchedules.filter(x=>teams.has(x.equipo_id)&&x.activo!==false).length}
function coachAvailabilityConflictRows(c,draft){const byDay=new Map(draft.map(r=>[r.day,r])),currentTeams=new Set((c?.assignments||[]).filter(a=>assignmentState(a)==='active').map(a=>a.teamId)),issues=[];for(const h of dbTeamSchedules.filter(x=>currentTeams.has(x.equipo_id)&&x.activo!==false)){const r=byDay.get(Number(h.dia_semana)),team=coachTeamName(h.equipo_id),start=minutesOfTime(h.hora_inicio),end=minutesOfTime(h.hora_fin,{end:true});if(!r?.tipo){issues.push(`${COACH_DAY_NAMES[h.dia_semana]} ${String(h.hora_inicio).slice(0,5)}–${String(h.hora_fin).slice(0,5)} · ${team}: disponibilidad sin indicar`);continue}if(r.tipo==='no_disponible'){issues.push(`${COACH_DAY_NAMES[h.dia_semana]} · ${team}: marcado no disponible`);continue}const lim=coachAvailabilityLimits(Number(h.dia_semana)),open=minutesOfTime(lim.open),close=minutesOfTime(lim.close,{end:true});let aStart=open,aEnd=close;if(r.tipo==='desde')aStart=minutesOfTime(r.hora_desde);if(r.tipo==='franja'){aStart=minutesOfTime(r.hora_desde);aEnd=minutesOfTime(r.hora_hasta,{end:true})}if(start<aStart||end>aEnd)issues.push(`${COACH_DAY_NAMES[h.dia_semana]} ${String(h.hora_inicio).slice(0,5)}–${String(h.hora_fin).slice(0,5)} · ${team}: fuera de disponibilidad (${coachAvailabilityLabel(r)})`)}return issues}
function coachAvailabilityRowHtml(r,prefix){const lim=coachAvailabilityLimits(r.day),starts=coachTimeOptions(r.day,{includeMidnight:false}),ends=coachTimeOptions(r.day,{includeMidnight:true}),showStart=['desde','franja'].includes(r.tipo),showEnd=r.tipo==='franja';return`<div class="availability-row" data-day="${r.day}"><div class="availability-day"><strong>${COACH_DAY_NAMES[r.day]}</strong><span class="meta">${lim.open}–00:00</span></div><label>Disponibilidad<select data-avail-type><option value="" ${!r.tipo?'selected':''}>Sin indicar</option><option value="no_disponible" ${r.tipo==='no_disponible'?'selected':''}>No disponible</option><option value="todo_dia" ${r.tipo==='todo_dia'?'selected':''}>Todo el horario del club</option><option value="desde" ${r.tipo==='desde'?'selected':''}>Disponible desde</option><option value="franja" ${r.tipo==='franja'?'selected':''}>Franja horaria</option></select></label><label class="availability-time ${showStart?'':'hidden'}">Desde<select data-avail-start>${starts.map(v=>`<option value="${v}" ${r.hora_desde===v?'selected':''}>${v}</option>`).join('')}</select></label><label class="availability-time ${showEnd?'':'hidden'}">Hasta<select data-avail-end>${ends.map(v=>`<option value="${v}" ${r.hora_hasta===v?'selected':''}>${v}</option>`).join('')}</select></label></div>`}
function coachAvailabilityReadOnlyRowHtml(r){const lim=coachAvailabilityLimits(r.day);return`<div class="availability-row availability-row-readonly"><div class="availability-day"><strong>${COACH_DAY_NAMES[r.day]}</strong><span class="meta">${lim.open}–00:00</span></div><div class="availability-readonly-value"><span class="meta">Disponibilidad</span><strong>${esc(coachAvailabilityLabel(r))}</strong></div></div>`}
function readCoachAvailabilityFrom(root){const rows=[];root.querySelectorAll('.availability-row').forEach(el=>{const day=Number(el.dataset.day),tipo=el.querySelector('[data-avail-type]')?.value||'',hora_desde=el.querySelector('[data-avail-start]')?.value||'',hora_hasta=el.querySelector('[data-avail-end]')?.value||'';rows.push({day,tipo,hora_desde,hora_hasta})});return rows}
function validateCoachAvailability(rows,{confirm=false}={}){if(confirm&&rows.some(r=>!r.tipo))return'Para confirmar la disponibilidad debes indicar los siete días.';for(const r of rows){if(!r.tipo)continue;const lim=coachAvailabilityLimits(r.day),min=minutesOfTime(lim.open),start=minutesOfTime(r.hora_desde),end=minutesOfTime(r.hora_hasta,{end:true});if(['desde','franja'].includes(r.tipo)&&(!Number.isFinite(start)||start<min||start>=1440))return`${COACH_DAY_NAMES[r.day]}: la hora de inicio debe estar entre ${lim.open} y 23:30.`;if(r.tipo==='franja'&&(!Number.isFinite(end)||end<=start||end>1440))return`${COACH_DAY_NAMES[r.day]}: la hora de fin debe ser posterior al inicio; 00:00 representa el cierre del día.`}return''}
async function saveCoachAvailability(c,root,confirm){if(!sb||!c)return;const season=dbActiveSeason();if(!season){showAppMessage('No hay temporada activa.');return}const rows=readCoachAvailabilityFrom(root),err=validateCoachAvailability(rows,{confirm});if(err){showAppMessage(err);return}const payload=rows.filter(r=>r.tipo).map(r=>({dia_semana:r.day,tipo:r.tipo,hora_desde:['desde','franja'].includes(r.tipo)?r.hora_desde:null,hora_hasta:r.tipo==='franja'?r.hora_hasta:null}));const btn=confirm?root.querySelector('[data-confirm-availability]'):root.querySelector('[data-save-availability]'),old=btn?.textContent;if(btn){btn.disabled=true;btn.textContent=confirm?'Confirmando…':'Guardando…'}try{const {error}=await sb.rpc('guardar_disponibilidad_entrenador',{p_entrenador_id:c.id,p_temporada_id:season.id,p_disponibilidad:payload,p_confirmar:confirm});if(error)throw error;await loadSupabaseCoaches();const fresh=coaches.find(x=>x.id===c.id);renderCoachAvailabilityPanel(root,fresh,{self:root.id==='selfCoachAvailabilityPanel'});renderCoaches();showAppMessage(confirm?'Disponibilidad confirmada correctamente.':'Disponibilidad guardada como borrador. Queda pendiente de confirmar.')}catch(e){showAppMessage(`No se ha podido guardar la disponibilidad: ${e.message||e}`)}finally{if(btn&&old){btn.disabled=false;btn.textContent=old}}}
function renderCoachAvailabilityPanel(rootOrSelector,c,{self=false}={}){
  const root=typeof rootOrSelector==='string'?$(rootOrSelector):rootOrSelector;
  if(!root)return;
  if(!c){
    root.innerHTML='<div class="meta">Guarda primero el entrenador para gestionar su disponibilidad.</div>';
    return;
  }
  let draft=coachAvailabilityDraft(c);
  const confirmedDate=c.availabilityConfirmedAt?fmt(String(c.availabilityConfirmedAt).slice(0,10)):'';
  const state=c.availabilityConfirmed
    ? `<span class="status complete">Confirmada</span>${confirmedDate?`<span class="meta"> ${confirmedDate}</span>`:''}`
    : '<span class="status pending">Pendiente de confirmar</span>';
  if(!self){
    const ownerState=c.availabilityConfirmed
      ? `<span class="status complete">Confirmada por el entrenador</span>${confirmedDate?`<span class="meta"> ${confirmedDate}</span>`:''}`
      : '<span class="status pending">Pendiente de confirmar por el entrenador</span>';
    root.innerHTML=`<div class="availability-head"><div><strong>Disponibilidad semanal · ${esc(dbActiveSeason()?.name||'temporada activa')}</strong><div class="meta">Información declarada por el propio entrenador. Club y Administrador disponen únicamente de consulta.</div></div><div>${ownerState}</div></div><div class="availability-grid availability-grid-readonly">${draft.map(coachAvailabilityReadOnlyRowHtml).join('')}</div><div class="availability-conflicts" data-availability-conflicts></div><div class="meta">Solo el entrenador puede crear, modificar, guardar como borrador o confirmar su disponibilidad.</div>`;
    const issues=coachAvailabilityConflictRows(c,draft),box=root.querySelector('[data-availability-conflicts]');
    if(box){const n=coachAvailabilityScheduleCount(c);box.innerHTML=!n?'<div class="info-card"><strong>Sin horarios de equipo cargados para comprobar incompatibilidades.</strong></div>':issues.length?`<div class="warning-box"><strong>${issues.length} aviso(s) con horarios de equipo</strong><ul>${issues.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:'<div class="success-box"><strong>Sin incompatibilidades detectadas con los horarios de equipo cargados.</strong></div>'}
    return;
  }
  root.innerHTML=`<div class="availability-head"><div><strong>Disponibilidad semanal · ${esc(dbActiveSeason()?.name||'temporada activa')}</strong><div class="meta">Una franja por día. L–V 16:00–00:00 · S–D 08:00–00:00. “Todo el horario” se refiere al horario de apertura del club.</div></div><div>${state}</div></div><div class="availability-grid">${draft.map(r=>coachAvailabilityRowHtml(r,'self')).join('')}</div><div class="availability-conflicts" data-availability-conflicts></div><div class="availability-actions"><button type="button" class="secondary" data-save-availability>Guardar borrador</button><button type="button" class="primary" data-confirm-availability>Confirmar disponibilidad</button></div><div class="meta">Modificar una disponibilidad ya confirmada y guardarla como borrador la dejará pendiente de confirmar. Las incompatibilidades con horarios de equipo son avisos y no bloquean el guardado.</div>`;
  const refresh=()=>{
    draft=readCoachAvailabilityFrom(root);
    root.querySelectorAll('.availability-row').forEach(el=>{
      const tipo=el.querySelector('[data-avail-type]').value;
      const times=el.querySelectorAll('.availability-time');
      times[0]?.classList.toggle('hidden',!['desde','franja'].includes(tipo));
      times[1]?.classList.toggle('hidden',tipo!=='franja');
    });
    const issues=coachAvailabilityConflictRows(c,draft);
    const box=root.querySelector('[data-availability-conflicts]');
    if(box){
      const n=coachAvailabilityScheduleCount(c);box.innerHTML=!n
        ? '<div class="info-card"><strong>Sin horarios de equipo cargados para comprobar incompatibilidades.</strong></div>'
        : issues.length
        ? `<div class="warning-box"><strong>${issues.length} aviso(s) con horarios de equipo</strong><ul>${issues.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`
        : '<div class="success-box"><strong>Sin incompatibilidades detectadas con los horarios de equipo cargados.</strong></div>';
    }
  };
  root.querySelectorAll('select').forEach(el=>el.addEventListener('change',refresh));
  root.querySelector('[data-save-availability]')?.addEventListener('click',()=>saveCoachAvailability(c,root,false));
  root.querySelector('[data-confirm-availability]')?.addEventListener('click',()=>saveCoachAvailability(c,root,true));
  refresh();
}

async function refreshCoachAdminTabFromServer(name){
  if(!sb||currentUser?.source!=='supabase'||!editingCoachId)return;
  const modal=$('#coachModal');
  if(!modal?.open)return;
  try{
    await loadSupabaseCoaches();
    const c=coaches.find(x=>x.id===editingCoachId);
    if(!c)return;
    // V93.2: las pestañas administrativas nunca reutilizan una instantanea antigua.
    // Al entrar en una pestaña se vuelve a leer Supabase y se reconstruye su panel.
    if(name==='summary')renderCoachAdminSummary(c);
    else if(name==='availability')renderCoachAvailabilityPanel('#coachAvailabilityPanel',c);
    else if(name==='medical')renderCoachAdminMedical(c);
    else if(name==='history')renderCoachAdminHistory(c);
    else if(name==='teams'){
      pendingCoachAssignments=(c.assignments||[]).filter(a=>assignmentState(a)!=='finished').map(a=>({...a}));
      renderCoachAssignments();
    }
    sessionLastServerRefreshAt=Date.now();
  }catch(err){
    console.warn('V93.2 refresco de ficha de entrenador',err);
    showAppMessage(`No se han podido actualizar los datos antes de abrir la pestaña: ${err.message||err}`);
  }
}
async function coachAdminTab(name='summary'){
  const modal=$('#coachModal');if(!modal)return;
  if(currentUser?.source==='supabase'&&editingCoachId)await refreshCoachAdminTabFromServer(name);
  modal.querySelectorAll('[data-coach-tab]').forEach(b=>{const on=b.dataset.coachTab===name;b.classList.toggle('active',on);b.setAttribute('aria-selected',on?'true':'false')});
  modal.querySelectorAll('[data-coach-panel]').forEach(p=>p.classList.toggle('active',p.dataset.coachPanel===name));
}
function bindCoachAdminTabs(){const modal=$('#coachModal');if(!modal)return;modal.querySelectorAll('[data-coach-tab]').forEach(b=>b.onclick=()=>coachAdminTab(b.dataset.coachTab))}
function renderCoachAdminSummary(c){const el=$('#coachAdminSummary');if(!el)return;if(!c){el.innerHTML='<div class="info-card"><strong>Nuevo entrenador</strong><p>Completa Datos y, si procede, Equipos. La información restante estará disponible tras guardar.</p></div>';return}const active=(c.assignments||[]).filter(a=>assignmentState(a)==='active');const teams=active.map(a=>`<div class="coach-summary-line"><strong>${esc(coachTeamName(a.teamId))}</strong><span>${esc(coachRoleLabel(a.coachRole))}</span></div>`).join('')||'<div class="meta">Sin asignación actual.</div>';const med=c.medicalState||{key:'missing',label:'Sin fecha'};const av=c.seasonState==='sin_asignacion'?'No requerida mientras no tenga asignación':c.availabilityConfirmed?`Confirmada${c.availabilityConfirmedAt?' · '+fmt(String(c.availabilityConfirmedAt).slice(0,10)):''}`:'Pendiente de confirmar';el.innerHTML=`<div class="coach-summary-grid"><section class="person-admin-card"><span class="eyebrow dark">Estado</span><div class="relation-line"><strong>${c.seasonState==='activo'?'Activo':c.seasonState==='sin_asignacion'?'Sin asignación':'Baja'}</strong><span>${esc(av)}</span></div></section><section class="person-admin-card"><span class="eyebrow dark">Equipos actuales</span>${teams}</section><section class="person-admin-card"><span class="eyebrow dark">Indicadores</span><div class="coach-indicators"><span class="status ${medicalVisualClass(med)}">RRMM · ${esc(med.label)}</span><span class="status ${coachBenchClass(c)}">Banquillo · ${esc(coachBenchLabel(c))}</span><span class="coach-mini-indicator">${esc(c.delegateCourse?'Delegado ✓':c.delegateInProgress?'Delegado en curso':'Sin Delegado')}</span></div></section></div>`}
function renderCoachAdminMedical(c){const el=$('#coachAdminMedical');if(!el)return;if(!c){el.innerHTML='<div class="meta">Guarda primero el entrenador.</div>';return}const m=effectiveMedicalState(c);el.innerHTML=`<div class="person-admin-card"><span class="eyebrow dark">Reconocimiento médico</span><div class="relation-line"><strong>Estado</strong><span class="status ${medicalVisualClass(m)}">${esc(m.label)}</span></div>${c.medical?.fecha_reconocimiento?`<div class="relation-line"><strong>Último reconocimiento</strong><span>${fmt(c.medical.fecha_reconocimiento)}</span></div>`:''}${c.medical?.fecha_valido_hasta?`<div class="relation-line"><strong>Válido hasta</strong><span>${fmt(c.medical.fecha_valido_hasta)}</span></div>`:''}${c.appointment?`<div class="relation-line"><strong>${appointmentIsPast(c.appointment)?'Cita pendiente de resultado':'Próxima cita'}</strong><span>${esc(formatDateTime(c.appointment.fecha_hora))}</span></div>`:''}<p class="meta">El RRMM y su cita pertenecen a la Persona. Si también tiene ficha de jugador, ambas vistas comparten exactamente los mismos datos.</p><div class="modal-actions"><button type="button" class="primary" id="manageCoachMedical">Gestionar RRMM / cita</button></div></div>`;const b=$('#manageCoachMedical');if(b)b.onclick=()=>openRemoteCoachMedical(c.id)}
function coachHistoryCategoryLabel(v){return v==='equipo'?'Equipos':v==='formacion'?'Formación':v==='licencia'?'Licencia RFFM':v==='rrmm'?'RRMM':v==='disponibilidad'?'Disponibilidad':'Administración'}
function coachHistoryCategoryClass(v){return ['equipo','formacion','licencia','rrmm','disponibilidad'].includes(v)?v:'admin'}
function coachHistoryMoment(row){
  if(row?.fecha_referencia)return fmt(String(row.fecha_referencia).slice(0,10));
  if(!row?.evento_at)return '—';
  return fmt(String(row.evento_at).slice(0,10));
}
function coachHistoryActor(row){
  const who=String(row?.actor_nombre||'').trim(),mail=String(row?.actor_email||'').trim();
  if(who&&mail)return `${esc(who)} · ${esc(mail)}`;
  if(who)return esc(who);
  if(mail)return esc(mail);
  return '';
}
function coachHistoryHtml(rows=[]){
  if(!rows.length)return '<div class="info-card"><strong>Sin eventos históricos registrados.</strong><p>Los futuros cambios relevantes quedarán trazados automáticamente.</p></div>';
  return `<div class="coach-history-timeline">${rows.map(row=>{
    const actor=coachHistoryActor(row),cat=coachHistoryCategoryLabel(row.categoria),stamp=row.evento_at?new Date(row.evento_at).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'}):'';
    return `<article class="coach-history-event"><div class="coach-history-rail"><span class="coach-history-dot ${coachHistoryCategoryClass(row.categoria)}"></span></div><div class="coach-history-content"><div class="coach-history-head"><div><span class="coach-history-category">${esc(cat)}</span><strong>${esc(row.titulo||'Evento')}</strong></div><time>${esc(coachHistoryMoment(row))}</time></div>${row.detalle?`<p>${esc(row.detalle)}</p>`:''}<div class="coach-history-meta">${actor?`<span>Realizado por ${actor}</span>`:'<span>Actor no registrado en el dato histórico</span>'}${stamp?`<span>Registro: ${esc(stamp)}</span>`:''}</div></div></article>`;
  }).join('')}</div>`;
}
async function loadCoachAdminHistory(c){
  const el=$('#coachAdminHistory');if(!el||!c)return;
  const {data,error}=await sb.rpc('obtener_historico_entrenador',{p_entrenador_id:c.id});
  if(error){console.error('Histórico entrenador',error);const fallback=(c.assignments||[]).slice().sort((a,b)=>String(b.startDate||'').localeCompare(String(a.startDate||''))).map(a=>`<div class="history-item"><strong>${esc(coachTeamName(a.teamId))} · ${esc(coachRoleLabel(a.coachRole))}</strong><span>${fmt(a.startDate)} → ${fmt(a.endDate)}</span></div>`).join('');el.innerHTML=`<div class="warning-box"><strong>No se ha podido cargar el histórico unificado.</strong><p>${esc(error.message||String(error))}</p></div><div class="person-admin-card"><span class="eyebrow dark">Etapas disponibles</span>${fallback||'<div class="meta">Sin etapas registradas.</div>'}</div>`;return}
  el.innerHTML=`<div class="coach-history-intro"><div><span class="eyebrow dark">Línea temporal</span><strong>${data?.length||0} evento(s) documentados</strong></div><p class="meta">Integra equipos y funciones, formación, licencias, RRMM, disponibilidad y cambios administrativos. Solo muestra hechos respaldados por la base de datos.</p></div>${coachHistoryHtml(data||[])}`;
}
function renderCoachAdminHistory(c){
  const el=$('#coachAdminHistory');if(!el)return;
  if(!c){el.innerHTML='<div class="meta">Guarda primero el entrenador.</div>';return}
  if(currentUser?.source==='supabase'){
    el.innerHTML='<div class="info-card"><strong>Cargando histórico…</strong></div>';
    loadCoachAdminHistory(c);
    return;
  }
  const rows=(c.assignments||[]).slice().sort((a,b)=>String(b.startDate||'').localeCompare(String(a.startDate||''))).map(a=>`<div class="history-item"><strong>${esc(coachTeamName(a.teamId))} · ${esc(coachRoleLabel(a.coachRole))}</strong><span>${fmt(a.startDate)} → ${fmt(a.endDate)}</span></div>`).join('');
  el.innerHTML=`<div class="person-admin-card"><span class="eyebrow dark">Histórico deportivo disponible</span>${rows||'<div class="meta">Sin etapas registradas.</div>'}</div>`;
}

function renderCoachAssignments(){renderAssignmentList('#coachAssignmentsList',pendingCoachAssignments,'remove-coach-assignment');$$('.remove-coach-assignment').forEach(b=>b.onclick=()=>{pendingCoachAssignments.splice(+b.dataset.index,1);renderCoachAssignments()})}

async function fillCoachPersonSelect(preselect=null){
  if(!dbPersons.length)await loadSupabasePersons();
  const sel=$('#coachPersonSelect');if(!sel)return;
  const trainerPersonIds=new Set(coaches.map(c=>c.personId));
  const options=dbPersons.filter(p=>p.activo!==false).map(p=>({p,isCoach:trainerPersonIds.has(p.id)}));
  sel.innerHTML='<option value="">Selecciona una persona…</option>'+options.map(({p,isCoach})=>`<option value="${esc(p.id)}" ${isCoach?'data-coach="yes"':''}>${esc(remotePersonName(p))}${p.email_contacto?' · '+esc(p.email_contacto):''}${isCoach?' · ya entrenador':''}</option>`).join('');
  if(preselect&&[...sel.options].some(o=>o.value===preselect))sel.value=preselect;
}
function applyCoachPersonToForm(personId){
  const p=dbPersons.find(x=>x.id===personId),f=$('#coachForm');if(!p||!f)return;selectedCoachPersonId=p.id;
  f.elements.firstName.value=p.nombre||'';f.elements.lastName1.value=p.primer_apellido||'';f.elements.lastName2.value=p.segundo_apellido||'';f.elements.email.value=p.email_contacto||'';f.elements.phone.value=p.telefono||'';
  ['firstName','lastName1','lastName2','email','phone'].forEach(n=>{if(f.elements[n])f.elements[n].readOnly=true});
}
async function openCoachForNew(personId=null){
  if(!can('coaches.manage')){showAppMessage('No tienes capacidad para gestionar entrenadores.');return}
  editingCoachId=null;selectedCoachPersonId=null;pendingCoachAssignments=[];setCoachAssignmentGuard('');const cp=$('#coachMinorConsentPanel');if(cp){cp.hidden=true;cp.innerHTML=''}const f=$('#coachForm');f.reset();
  ['firstName','lastName1','lastName2','email','phone'].forEach(n=>{if(f.elements[n])f.elements[n].readOnly=true});
  f.elements.active.value='yes';fillAssignmentTeamSelect('#coachAssignmentTeam');$('#coachAssignmentStart').value=isoToday();$('#coachAssignmentEnd').value=dbActiveSeason()?.endDate||'';renderCoachAssignments();renderCoachAvailabilityPanel('#coachAvailabilityPanel',null);
  await fillCoachPersonSelect(personId);$('#coachPersonSelectorWrap').hidden=false;$('#coachModalTitle').textContent='Asignar rol Entrenador';
  if(personId){applyCoachPersonToForm(personId)}
  renderCoachNormalizedSummary(null);renderCoachAdminSummary(null);renderCoachAdminMedical(null);renderCoachAdminHistory(null);bindCoachAdminTabs();coachAdminTab('data');
  $('#coachModal').showModal();
}
function setCoachAssignmentGuard(message='',kind='warning'){
  const el=$('#coachAssignmentGuard');if(!el)return;el.textContent=message;el.hidden=!message;el.className=message?(kind==='ok'?'success-box':'warning-box'):'';
}
let coachReturnToPerson=null;
function openCoachForEdit(id){if(!can('coaches.manage'))return;coachReturnToPerson=null;const c=coaches.find(x=>x.id===id);if(!c)return;setCoachAssignmentGuard('');editingCoachId=id;selectedCoachPersonId=c.personId;$('#coachPersonSelectorWrap').hidden=true;pendingCoachAssignments=(c.assignments||[]).filter(a=>assignmentState(a)!=='finished').map(a=>({...a}));const f=$('#coachForm');f.elements.firstName.value=c.firstName||String(c.name||'').split(' ')[0]||'';f.elements.lastName1.value=c.lastName1||String(c.name||'').split(' ').slice(1).join(' ');f.elements.lastName2.value=c.lastName2||'';f.elements.email.value=c.email||'';f.elements.phone.value=c.phone||'';f.elements.active.value=c.active?'yes':'no';fillAssignmentTeamSelect('#coachAssignmentTeam');renderCoachAssignments();['firstName','lastName1','lastName2','email','phone'].forEach(n=>{if(f.elements[n])f.elements[n].readOnly=true});$('#coachModalTitle').textContent='Editar entrenador';renderCoachMinorConsentPanel();renderCoachNormalizedSummary(c);renderCoachAvailabilityPanel('#coachAvailabilityPanel',c);renderCoachAdminSummary(c);renderCoachAdminMedical(c);renderCoachAdminHistory(c);bindCoachAdminTabs();coachAdminTab('summary');$('#coachModal').showModal()}
async function saveRemoteCoach(form){
  if(!can('coaches.manage'))return;
  const isNewCoach=!editingCoachId,fd=new FormData(form),old=coaches.find(c=>c.id===editingCoachId),personId=old?.personId||selectedCoachPersonId||$('#coachPersonSelect')?.value,btn=form.querySelector('button[type="submit"]');
  if(!personId){showAppMessage('Selecciona primero una Persona existente.');return}
  if(!editingCoachId&&!can('coaches.manage')){showAppMessage('No tienes capacidad para gestionar entrenadores.');return}
  const person=dbPersons.find(x=>x.id===personId);const personEmail=String(person?.email_contacto||old?.email||fd.get('email')||'').trim().toLowerCase();if(fd.get('active')==='yes'&&!personEmail){showAppMessage('Todo entrenador activo necesita un correo electrónico propio antes de completar el alta.');return}
  if(btn){btn.disabled=true;btn.textContent='Guardando…'}
  try{
    const {data:coachId,error}=await sb.rpc('asignar_rol_entrenador',{p_persona_id:personId,p_licencia_tipo:old?.legacyLicenseType||null,p_licencia_numero:old?.legacyLicenseNumber||null,p_curso_delegado:old?.legacyDelegateCourse===true,p_activo:fd.get('active')==='yes',p_observaciones:old?.legacyNotes||null});if(error)throw error;
    const linkedAuthUserId=person?.auth_user_id||old?.userId||null;
    if(isNewCoach&&!linkedAuthUserId&&fd.get('active')==='yes')await invokeAccessManager({action:'invite_coach_user',persona_id:personId,redirect_to:AUTH_REDIRECT_URL});
    const payload=pendingCoachAssignments.map(a=>({team_id:a.teamId,funcion:a.coachRole,fecha_desde:a.startDate,fecha_hasta:a.endDate||null,reemplazar_principal:a.replacePrincipal===true}));
    const {error:aerr}=await sb.rpc('guardar_asignaciones_entrenador',{p_entrenador_id:coachId,p_asignaciones:payload});if(aerr)throw aerr;
    coachReturnToPerson=null;
    await loadSupabaseCoaches();if((currentUser.roles||[]).includes('admin'))await loadSupabasePersons();editingCoachId=null;selectedCoachPersonId=null;pendingCoachAssignments=[];form.reset();$('#coachModal').close();renderCoaches();renderStructure();renderPersons();await showAppConfirm({mode:'info',tone:'success',eyebrow:'CUERPO TÉCNICO',title:'Entrenador guardado',message:'Los datos del entrenador se han guardado correctamente.',confirmLabel:'Aceptar'});
  }catch(err){
    console.error('Guardar entrenador',err);
    if(editingCoachId){
      try{await loadSupabaseCoaches();const persisted=coaches.find(c=>c.id===editingCoachId);pendingCoachAssignments=(persisted?.assignments||[]).filter(a=>assignmentState(a)!=='finished').map(a=>({...a}));renderCoachAssignments()}catch(reloadErr){console.warn('No se pudo restaurar la asignación persistida',reloadErr)}
    }
    setCoachAssignmentGuard(String(err.message||err).includes('autorizacion expresa')?'No se ha añadido la asignación: falta la autorización expresa del tutor.':'');
    showAppMessage(`No se ha podido guardar el entrenador: ${err.message||err}`)
  }finally{if(btn){btn.disabled=false;btn.textContent='Guardar entrenador'}}
}
function renderTeamsSummary(){if(!$('#teamsTable'))return;const source=dbStructureLoaded?sortTeamsByCategoryAge(dbSeasonTeams(),true):sortTeamsByCategoryAge(currentSeasonTeams(),false);const catName=id=>dbStructureLoaded?dbCategoryName(id):categoryName(id);$('#teamsTable').innerHTML=source.map(t=>`<tr><td><strong>${esc(t.name)}</strong></td><td>${esc(catName(t.categoryId))}</td><td>${dbStructureLoaded?'—':playerTeams.filter(a=>a.teamId===t.id&&a.seasonId===currentSeasonId&&assignmentState(a)==='active').length}</td><td>${coaches.filter(c=>c.active&&(c.assignments||[]).some(a=>a.teamId===t.id&&assignmentState(a)==='active')).length||'—'}</td><td><span class="status ${t.active?'complete':'returned'}">${t.active?'Activo':'Inactivo'}</span></td></tr>`).join('')}

function renderClubUsers(){if(!$('#clubUsersTable'))return;const rows=users.filter(u=>internalRoles(u).length);$('#clubUsersTable').innerHTML=rows.map(u=>{const c=coaches.find(x=>x.userId===u.id),ts=c?(c.assignments||[]).filter(a=>assignmentState(a)==='active').map(a=>teamName(a.teamId)).join(', '):'—';const badges=(u.roles||[]).map(r=>`<span class="role-badge">${esc(roleLabel(r))}</span>`).join('');return`<tr><td><strong>${esc(u.name)}</strong></td><td>${esc(u.email)}</td><td><div class="role-badges">${badges}</div></td><td>${esc(ts||'—')}</td><td><span class="status ${u.active?'complete':'returned'}">${u.active?'Activo':'Inactivo'}</span></td><td><button class="secondary tiny toggle-user" data-id="${u.id}">${u.active?'Desactivar':'Activar'}</button></td></tr>`}).join('');$$('.toggle-user').forEach(b=>b.onclick=()=>{users=users.map(u=>u.id===b.dataset.id?{...u,active:!u.active}:u);saveUsers();renderClubUsers()})}

function renderPersons(){
  if(!$('#personsTable'))return;
  if(currentUser?.source==='supabase')return renderRemotePersons({reload:!remotePersonsPreparedRows.length});
  const pairs=duplicatePairs();$('#duplicateCount').textContent=String(pairs.length);$('#duplicateList').innerHTML=pairs.length?pairs.map(d=>`<div class="duplicate-card"><div><strong>${esc(d.a.name)} ↔ ${esc(d.b.name)}</strong><span>${esc(d.reasons.join(', '))}</span></div><button class="secondary tiny merge-persons" data-a="${d.a.id}" data-b="${d.b.id}">Fusionar</button></div>`).join(''):'<div class="empty-note">No se han detectado posibles duplicados.</div>';$('#personsTable').innerHTML=persons.map(p=>{const us=users.filter(u=>u.personId===p.id),ps=players.filter(x=>x.personId===p.id),roles=[...new Set(us.flatMap(u=>u.roles||[]))];const emails=[...new Set(us.flatMap(u=>[u.email,...(u.emailAliases||[])]).filter(Boolean))];return`<tr><td><strong>${esc(p.name)}</strong></td><td>${esc(emails.join(', ')||'—')}</td><td><div class="role-badges">${roles.map(r=>`<span class="role-badge">${esc(roleLabel(r))}</span>`).join('')||'—'}</div></td><td>—</td><td></td></tr>`}).join('');
}
async function loadRemotePersonRelations(personId){
  const today=isoToday();
  const [playerRes,repRes,coachRes]=await Promise.all([
    sb.from('jugadores').select('id,activo,fecha_alta,fecha_baja').eq('persona_id',personId),
    sb.from('representaciones_jugador').select('id,jugador_id,fecha_desde,fecha_hasta,excepcion_representacion_adulto').eq('representante_persona_id',personId),
    sb.from('entrenadores').select('id,activo,licencia_tipo,licencia_numero,curso_delegado').eq('persona_id',personId)
  ]);
  if(playerRes.error)throw playerRes.error;if(repRes.error)throw repRes.error;if(coachRes.error)throw coachRes.error;
  const reps=(repRes.data||[]).filter(r=>(!r.fecha_desde||r.fecha_desde<=today)&&(!r.fecha_hasta||r.fecha_hasta>=today));
  const coach=(coachRes.data||[])[0]||null;
  let assignments=[];
  if(coach){const ar=await sb.from('asignaciones_entrenador_equipo').select('id,equipo_id,funcion,fecha_desde,fecha_hasta,cancelada_at,motivo_fin').eq('entrenador_id',coach.id);if(ar.error)throw ar.error;assignments=(ar.data||[]).filter(a=>!a.cancelada_at)}
  return {players:playerRes.data||[],representations:reps,coach,assignments};
}
function setPersonAdminTab(tab){
  $$('#personAdminTabs [data-person-tab]').forEach(b=>b.classList.toggle('active',b.dataset.personTab===tab));
  $$('#personAdminModal [data-person-panel]').forEach(p=>p.classList.toggle('active',p.dataset.personPanel===tab));
}
async function regPeopleRenderAdminProof(personId){
  const host=$('#personAdminProofState');if(!host||!can('people.manage'))return;
  host.dataset.estado='desconocido';
  host.textContent='Consultando documentación de identidad...';
  const {data,error}=await sb.from('documentos')
    .select('id,storage_bucket,storage_path,estado,motivo_rechazo,nombre_original,fecha_subida')
    .eq('persona_id',personId).eq('tipo','identidad_persona')
    .order('created_at',{ascending:false}).limit(5);
  if(error){host.textContent='No se pudo consultar la acreditación: '+String(error.message||error);return;}
  const docs=data||[],current=docs[0];
  host.dataset.estado=current?.estado||'sin_documento';
  if(!current){host.textContent='No consta copia documental de esta Persona. Las Personas existentes conservan sus autorizaciones previas.';return;}
  const labels={en_revision:'Pendiente de revisión',aceptado:'Validada',rechazado:'Rechazada',caducado:'Sustituida'};
  host.innerHTML=`<div class="meta"><strong>${esc(labels[current.estado]||current.estado)}</strong> · ${esc(current.nombre_original||'Documento')} ${current.motivo_rechazo?'· '+esc(current.motivo_rechazo):''}</div>
  <div class="modal-actions"><button type="button" class="secondary small" id="regPeopleAdminViewProof">Ver documento privado</button>
  ${current.estado==='en_revision'?'<button type="button" class="primary small" id="regPeopleAdminApproveProof">Validar identidad</button><button type="button" class="secondary small" id="regPeopleAdminRejectProof">Rechazar</button>':''}
  ${current.estado==='aceptado'?'<button type="button" class="secondary small" id="regPeopleAdminRevokeProof">Revocar acreditación</button>':''}</div>`;
  $('#regPeopleAdminViewProof').onclick=async()=>{
    try{if(current.storage_bucket!=='documentacion-federativa'||!current.storage_path?.startsWith(`identidades/${personId}/`))throw Error('Ruta documental no autorizada.');
      await openFederationDocument(current.storage_path);
    }catch(err){showAppMessage('No se pudo abrir la acreditación: '+String(err.message||err));}
  };
  const revoke=$('#regPeopleAdminRevokeProof');
  if(revoke)revoke.onclick=async()=>{
    const reason=await showAppPrompt('Motivo de revocación de la acreditación (mínimo 5 caracteres):');
    if(!reason?.trim()||reason.trim().length<5)return;
    if(!await showAppConfirm({message:'¿Revocar esta acreditación? Si la Persona es un adulto nuevo, se suspenderán sus perfiles personales Tutor y Jugador hasta volver a verificar su documento.'}))return;
    revoke.disabled=true;
    try{const {error}=await sb.rpc('reg_people_revocar_acreditacion_admin_v1',{p_documento_id:current.id,p_motivo:reason.trim()});
      if(error)throw error;await regPeopleRenderAdminProof(personId);
      showAppMessage('Acreditación revocada. El adulto tendrá que completar de nuevo la comprobación para recuperar sus funciones personales.');
    }catch(err){showAppMessage('No se pudo revocar: '+String(err.message||err));revoke.disabled=false;}
  };
  for(const [id,approve] of [['regPeopleAdminApproveProof',true],['regPeopleAdminRejectProof',false]]){
    const button=$('#'+id);if(!button)continue;
    button.onclick=async()=>{
      let reason=null;
      if(!approve){reason=await showAppPrompt('Motivo de rechazo (visible para la persona):');if(!reason?.trim())return;}
      if(approve&&!await showAppConfirm({message:'¿Has comprobado que el documento corresponde a esta Persona, que la fecha de nacimiento acredita mayoría de edad y que el DNI/NIE coincide?'}))return;
      button.disabled=true;
      try{const {error}=await sb.rpc('reg_people_revisar_acreditacion_admin_v1',{p_documento_id:current.id,p_aprobar:approve,p_motivo:reason});
        if(error)throw error;await regPeopleRenderAdminProof(personId);showAppMessage(approve?'Identidad validada.':'Documento rechazado; se solicitará subsanación.');
      }catch(err){showAppMessage('No se pudo revisar: '+String(err.message||err));button.disabled=false;}
    };
  }
}
async function openPersonAdmin(personId,tab='identity'){
  if(!can('people.manage'))return;
  await loadSupabasePersons();await loadSupabaseCoaches();
  const person=dbPersons.find(p=>p.id===personId);if(!person)return;
  selectedPersonAdminId=personId;
  const rel=await loadRemotePersonRelations(personId);
  const roles=remotePersonRoleCodes(personId);
  const f=$('#personAdminIdentityForm');
  f.elements.firstName.value=person.nombre||'';f.elements.lastName1.value=person.primer_apellido||'';f.elements.lastName2.value=person.segundo_apellido||'';f.elements.birth.value=person.fecha_nacimiento||'';f.elements.email.value=person.email_contacto||'';if(f.elements.emailConfirm)f.elements.emailConfirm.value=person.email_contacto||'';f.elements.phone.value=person.telefono||'';f.elements.active.value=person.activo===false?'no':'yes';
  const {data:personDoc,error:personDocError}=await sb.from('documentos_identidad').select('tipo,numero').eq('persona_id',personId).eq('activo',true).order('es_principal',{ascending:false}).limit(1).maybeSingle();
  if(personDocError)throw personDocError;
  f.elements.documentType.value=['dni','nie'].includes(personDoc?.tipo)?personDoc.tipo:'dni';
  f.elements.documentNumber.value=['dni','nie'].includes(personDoc?.tipo)?personDoc?.numero||'':'';
  f.dataset.originalDocumentType=f.elements.documentType.value;
  f.dataset.originalDocumentNumber=normDni(f.elements.documentNumber.value);
  const documentStatus=$('#personAdminDocumentStatus');if(documentStatus)documentStatus.textContent=personDoc?.numero?'Documento principal registrado ('+String(personDoc.tipo||'').toUpperCase()+').':'Sin DNI/NIE registrado: completa el dato antes de guardar una Persona adulta.';
  regPeopleSetAdultDocumentRequired(f);
  await regPeopleRenderAdminProof(personId);
  $('#personAdminName').textContent=remotePersonName(person);$('#personAdminMeta').textContent=person.email_contacto||'Sin correo de contacto';
  $('#personRoleAdmin').checked=roles.includes('administrador');$('#personRoleClub').checked=roles.includes('club');$('#personRoleCoach').checked=roles.includes('entrenador');
  $('#personPlayerRoleHint').textContent='Tutor/Familia y Jugador se adquieren por autoregistro. Si el Entrenador es menor, necesita autorización expresa del tutor para recibir asignaciones.';
  const isTutor=roles.includes('tutor')||rel.representations.length>0;
  $('#personDerivedRoles').innerHTML=`<div class="derived-role-row"><span>Tutor / Familia</span><strong>${isTutor?'✓ Activo':'—'}</strong></div><div class="derived-role-row"><span>Jugador federado</span><strong>${rel.players.length?`✓ ${rel.players.some(x=>x.activo!==false)?'Activo':'Histórico'}`:'—'}</strong></div>`;
  let accessState=null;
  if(person.auth_user_id){try{accessState=await getInternalAccessState(person.id)}catch(err){console.warn('No se pudo consultar el estado Auth',err)}}
  const linked=!!person.auth_user_id,confirmed=!!accessState?.confirmed;
  if(!linked){
    $('#personAuthState').innerHTML=`<span class="status pending">Sin cuenta vinculada</span><div class="meta">${person.email_contacto?'Puedes enviar una invitación o vincular una cuenta Auth ya existente.':'Añade primero un correo de contacto.'}</div>`;
  }else if(confirmed){
    $('#personAuthState').innerHTML=`<span class="status complete">Cuenta activada</span><div class="meta">Auth: ${esc(person.auth_user_id)}</div>`;
  }else{
    $('#personAuthState').innerHTML=`<span class="status pending">Pendiente de activación</span><div class="meta">Auth: ${esc(person.auth_user_id)} · El usuario todavía no ha completado el acceso.</div>`;
  }
  $('#linkPersonAuth').hidden=linked;$('#linkPersonAuth').disabled=!person.email_contacto;
  $('#createTemporaryAccess').hidden=linked;$('#createTemporaryAccess').disabled=!person.email_contacto;
  const resendBtn=$('#resendInternalInvitation');if(resendBtn){resendBtn.hidden=!linked||confirmed;resendBtn.disabled=!person.email_contacto}
  const teamNames=rel.assignments.map(a=>{const t=dbTeams.find(x=>x.id===a.equipo_id);return `${t?.name||'Equipo'} · ${coachRoleLabel(a.funcion)}${a.fecha_hasta?' · hasta '+fmt(a.fecha_hasta):''}`});
  $('#personRelationsPanel').innerHTML=`<section class="person-admin-card"><span class="eyebrow dark">Jugador</span>${rel.players.length?rel.players.map(x=>`<div class="relation-line"><strong>Ficha de jugador</strong><span>${x.activo!==false?'Activa':'Inactiva'}</span></div>`).join(''):'<div class="meta">No tiene ficha de jugador.</div>'}</section><section class="person-admin-card"><span class="eyebrow dark">Familia / representación</span>${rel.representations.length?`<div class="relation-line"><strong>${rel.representations.length} representación(es) activa(s)</strong><span>Perfil Familia derivado</span></div>`:'<div class="meta">No representa actualmente a ningún jugador.</div>'}</section><section class="person-admin-card"><span class="eyebrow dark">Entrenador</span>${rel.coach?`<div class="relation-line"><strong>${rel.coach.activo!==false?'Entrenador activo':'Entrenador inactivo'}</strong><span>${teamNames.join('<br>')||'Sin asignaciones activas'}</span></div><button type="button" class="secondary small" id="openCoachFromPerson">Abrir ficha de entrenador</button>`:'<div class="meta">No tiene extensión de entrenador.</div>'}</section>`;
  const coachBtn=$('#openCoachFromPerson');if(coachBtn)coachBtn.onclick=()=>{const c=coaches.find(x=>x.personId===personId);if(c){
    // Keep Person in the native dialog top layer; Coach becomes the topmost dialog.
    // Closing Coach reveals the same Person instance, tab and scroll position.
    openCoachForEdit(c.id);
    coachReturnToPerson={personId,tab:'relations'};
  }};
  setPersonAdminTab(tab);if(!$('#personAdminModal').open)$('#personAdminModal').showModal();
}
let remotePersonsRenderPromise=null;
let remotePersonsPreparedRows=[];
let regPeoplePersonModel=[];
function regPeopleFilteredRows(){
  const q=String($('#regPeoplePersonSearch')?.value||'').toLocaleLowerCase('es').trim(),filter=$('#regPeoplePersonFilter')?.value||'all';
  return regPeoplePersonModel.filter(item=>{
    if(q&&!item.search.includes(q))return false;
    return filter==='all'||(filter==='linked'&&item.linked)||(filter==='unlinked'&&!item.linked)||
      (filter==='internal'&&item.internal)||(filter==='family'&&item.roles.includes('tutor'))||
      (filter==='player'&&item.roles.includes('jugador'))||(filter==='inactive'&&!item.active);
  });
}
function paintRemotePersonsPage(){markListMetric('persons','localRenders');
  const body=$('#personsTable');if(!body||!can('people.manage'))return;
  const filtered=regPeopleFilteredRows();const pageRows=pagedRows('persons',filtered);
  body.innerHTML=pageRows.items.map(item=>item.html).join('')||'<tr><td colspan="6">No hay personas para este filtro.</td></tr>';
  $$('.person-row').forEach(r=>{r.onclick=()=>openPersonAdmin(r.dataset.person);r.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openPersonAdmin(r.dataset.person)}}});
  renderListPagination('persons',filtered.length,filtered.length,paintRemotePersonsPage);
}
function regPeopleRenderControlBoard(persons,consents){
  if(!can('people.manage'))return;
  const byId=new Map(persons.map(p=>[p.id,p]));
  const byRole=new Map();for(const code of ['administrador','club','entrenador','tutor','jugador'])byRole.set(code,persons.filter(p=>p.roles.includes(code)).length);
  const consentByPerson=new Map(consents.map(c=>[c.persona_menor_id,c]));
  const duplicateCandidates=new Map();const signals=new Map();
  for(const p of persons){for(const key of [p.email?`mail:${p.email.toLowerCase()}`:null,p.birth?`name:${p.searchName}|${p.birth}`:null]){
    if(!key)continue;const previous=signals.get(key);if(previous&&previous!==p.id){duplicateCandidates.set(previous,true);duplicateCandidates.set(p.id,true)}else signals.set(key,p.id);
  }}
  const pending=[];
  for(const p of persons){
    if(p.active&&!p.linked&&p.internal)pending.push({id:p.id,title:'Invitación o vinculación pendiente',meta:p.name,priority:1});
    if(duplicateCandidates.has(p.id))pending.push({id:p.id,title:'Coincidencia de identidad: revisar',meta:p.name,priority:0});
    const consent=consentByPerson.get(p.id);
    if(p.minor&&p.roles.includes('entrenador')&&!['aceptada'].includes(consent?.estado))pending.push({id:p.id,title:'Autorización de entrenador menor pendiente',meta:p.name,priority:0});
  }
  pending.sort((x,y)=>x.priority-y.priority||x.meta.localeCompare(y.meta,'es'));
  const metrics=[
    {id:'people',label:'Personas',count:persons.length,description:'Identidades únicas'},
    {id:'linked',label:'Con cuenta',count:persons.filter(p=>p.linked).length,description:'Auth vinculado'},
    {id:'internal',label:'Personal interno',count:persons.filter(p=>p.internal).length,description:'Funciones de gestión'},
    {id:'pending',label:'Actuaciones',count:pending.length,description:'Tareas por resolver'}
  ];
  $('#regPeopleMetrics').innerHTML=metrics.map(m=>ControlBoardUI.metric({...m,unit:'personas'})).join('');
  $('#regPeopleMetrics').querySelectorAll('[data-ops-owner]').forEach(button=>button.onclick=()=>{
    const kind=button.dataset.opsOwner;
    if(kind==='pending'){$('#regPeopleTaskList').scrollIntoView({behavior:'smooth',block:'center'});return;}
    $('#regPeoplePersonFilter').value=kind==='linked'?'linked':kind==='internal'?'internal':'all';
    $('#regPeoplePersonSearch').value='';resetListPage('persons');paintRemotePersonsPage();
  });
  $('#regPeopleRoleMatrix').innerHTML=[...byRole.entries()].map(([key,count])=>{
    const group=persons.filter(p=>p.roles.includes(key));
    const linked=group.filter(p=>p.linked).length;
    return `<div class="reg-people-role-cell"><strong>${esc(key==='tutor'?'Tutor/Familia':key)}</strong><span>${count} personas · ${linked} con cuenta</span><span>${count-linked} sin cuenta · ${group.filter(p=>!p.active).length} inactivas</span></div>`;
  }).join('');
  $('#regPeopleTaskList').innerHTML=pending.slice(0,40).map(t=>`<button class="reg-people-task" type="button" data-person-task="${esc(t.id)}"><strong>${esc(t.title)}</strong><span>${esc(t.meta)}</span></button>`).join('')||'<p class="meta">No hay actuaciones de acceso o identidad detectadas.</p>';
  $('#regPeopleTaskList').querySelectorAll('[data-person-task]').forEach(b=>b.onclick=()=>openPersonAdmin(b.dataset.personTask,'access'));
  $('#duplicateCount').textContent=String(duplicateCandidates.size);
  $('#duplicateList').textContent=duplicateCandidates.size?`${duplicateCandidates.size} Personas con señales coincidentes. Revisar individualmente; nunca fusionar automáticamente.`:'Sin coincidencias simples de nombre/fecha o correo en el directorio cargado.';
}
async function renderRemotePersons(options={}){
  markListMetric('persons','remoteRefreshes');
  const body=$('#personsTable');if(!body||!can('people.manage'))return;
  const reload=options.reload!==false;
  if(!reload&&remotePersonsPreparedRows.length){paintRemotePersonsPage();return}
  if(remotePersonsRenderPromise)return remotePersonsRenderPromise;
  remotePersonsRenderPromise=(async()=>{
    try{await loadSupabasePersons();await loadSupabaseCoaches();$('#duplicateCount').textContent='—';$('#duplicateList').innerHTML='<div class="empty-note">Persona es la identidad maestra. Perfiles y relaciones se administran desde su ficha sin duplicar identidades.</div>';
      // Exact, bounded batches: never send >40 IDs in one .in() nor silently truncate at 1000 rows.
      const personIds=dbPersons.map(p=>p.id);let playerRows=[],representationRows=[],consentRows=[];
      for(let offset=0;offset<personIds.length;offset+=40){
        const ids=personIds.slice(offset,offset+40);
        const [playersChunk,representationsChunk]=await Promise.all([
          regPeopleReadAll(()=>sb.from('jugadores').select('id,persona_id,activo',{count:'exact'}).in('persona_id',ids).order('id',{ascending:true})),
          regPeopleReadAll(()=>sb.from('representaciones_jugador').select('id,representante_persona_id,fecha_desde,fecha_hasta',{count:'exact'}).in('representante_persona_id',ids).order('id',{ascending:true}))
        ]);
        playerRows.push(...playersChunk);representationRows.push(...representationsChunk);
      }
      consentRows=await regPeopleReadAll(()=>sb.from('autorizaciones_menor').select('persona_menor_id,estado',{count:'exact'}).eq('tipo','entrenador_menor').order('id',{ascending:true}));
      const today=isoToday(),playerCountByPerson=new Map(),repCountByPerson=new Map();
      for(const x of playerRows)playerCountByPerson.set(x.persona_id,(playerCountByPerson.get(x.persona_id)||0)+1);
      for(const x of representationRows){if((!x.fecha_desde||x.fecha_desde<=today)&&(!x.fecha_hasta||x.fecha_hasta>=today))repCountByPerson.set(x.representante_persona_id,(repCountByPerson.get(x.representante_persona_id)||0)+1)}
      const rows=[],model=[];
      for(const p of dbPersons){
        const roles=remotePersonRoleCodes(p.id),coach=coaches.find(c=>c.personId===p.id);
        const relationBits=[];if((playerCountByPerson.get(p.id)||0)>0)relationBits.push('Jugador');if((repCountByPerson.get(p.id)||0)>0)relationBits.push('Tutor/Familia');if(coach)relationBits.push('Entrenador');
        const accessRoles=roles.filter(r=>['administrador','club','entrenador','jugador','tutor'].includes(r));
        const html=`<tr class="person-row" data-person="${esc(p.id)}" tabindex="0"><td><strong>${esc(remotePersonName(p))}</strong><div class="meta">${p.fecha_nacimiento?fmt(p.fecha_nacimiento):'Nacimiento no informado'}</div></td><td>${esc(p.email_contacto||'—')}</td><td><div class="role-badges">${accessRoles.map(r=>`<span class="role-badge">${esc(r==='tutor'?'Tutor/Familia':r)}</span>`).join('')||'—'}</div></td><td>${esc(relationBits.join(' · ')||'—')}</td><td>${p.auth_user_id?'<span class="status complete">Vinculada</span>':'<span class="status pending">Sin cuenta</span>'}</td><td><span class="status ${p.activo===false?'returned':'complete'}">${p.activo===false?'Inactiva':'Activa'}</span></td></tr>`;
        rows.push(html);
        const name=remotePersonName(p),searchName=name.toLocaleLowerCase('es');
        model.push({id:p.id,html,roles,name,email:p.email_contacto||'',birth:p.fecha_nacimiento||'',searchName,
          search:`${searchName} ${String(p.email_contacto||'').toLocaleLowerCase('es')}`,linked:Boolean(p.auth_user_id),
          active:p.activo!==false,internal:roles.some(r=>['administrador','club','entrenador'].includes(r)),
          minor:Boolean(p.fecha_nacimiento&&ageOn(p.fecha_nacimiento)<18)});
      }
      remotePersonsPreparedRows=rows;regPeoplePersonModel=model;
      regPeopleRenderControlBoard(model,consentRows);paintRemotePersonsPage();
    }catch(err){body.innerHTML=`<tr><td colspan="6">No se pudieron cargar las personas: ${esc(err.message||err)}</td></tr>`}
    finally{remotePersonsRenderPromise=null}
  })();
  return remotePersonsRenderPromise;
}
function regPeopleSetAdultDocumentRequired(form){
  if(!form)return;const age=ageOn(String(form.elements.birth?.value||''));const required=age===null||age>=18;
  if(form.elements.documentNumber)form.elements.documentNumber.required=required;
  if(form.elements.birth)form.elements.birth.required=true;
}
function regPeopleValidateAdminDocument(fd){
  const birth=String(fd.get('birth')||''),age=ageOn(birth),type=String(fd.get('documentType')||'dni'),doc=normDni(fd.get('documentNumber'));
  if(age===null)throw new Error('La fecha de nacimiento es obligatoria para identificar a una Persona.');
  const error=validateSpanishIdentity(type,doc,{required:age>=18});if(error)throw new Error(error);
}
for(const name of ['personForm','personAdminIdentityForm']){
  const form=$('#'+name);form?.elements.birth?.addEventListener('change',()=>regPeopleSetAdultDocumentRequired(form));
  if(form)regPeopleSetAdultDocumentRequired(form);
}
async function createRemotePerson(form){
  if(!can('people.manage'))return;const fd=new FormData(form);const email=String(fd.get('email')||'').trim(),emailConfirm=String(fd.get('emailConfirm')||'').trim();const emailError=validateRepeatedEmail(email,emailConfirm,{required:false});if(emailError){showAppMessage(emailError);return}
  const roleAdmin=fd.get('roleAdmin')==='on',roleClub=fd.get('roleClub')==='on',roleCoach=fd.get('roleCoach')==='on',sendInvite=roleAdmin||roleClub||roleCoach;
  if(sendInvite&&!email){showAppMessage('Indica un correo electrónico para enviar la invitación.');return}
  const submit=form.querySelector('button[type="submit"]');if(submit){submit.disabled=true;submit.textContent='Creando…'}
  try{
    regPeopleValidateAdminDocument(fd);
    const {data,error}=await sb.rpc('reg_people_guardar_persona_documento_admin_v1',{p_persona_id:null,p_nombre:String(fd.get('firstName')||'').trim(),p_primer_apellido:String(fd.get('lastName1')||'').trim(),p_segundo_apellido:String(fd.get('lastName2')||'').trim()||null,p_email:email||null,p_telefono:String(fd.get('phone')||'').trim()||null,p_fecha_nacimiento:String(fd.get('birth')||'')||null,p_activo:true,p_tipo:String(fd.get('documentType')||'dni'),p_numero:normDni(fd.get('documentNumber'))||null});if(error)throw error;
    if(roleAdmin||roleClub||roleCoach){const rr=await sb.rpc('actualizar_perfiles_persona_admin',{p_persona_id:data,p_administrador:roleAdmin,p_club:roleClub,p_entrenador:roleCoach,p_jugador:null});if(rr.error)throw rr.error;}
    if(sendInvite){await invokeAccessManager({action:'invite_internal_user',persona_id:data,redirect_to:AUTH_REDIRECT_URL})}
    form.reset();$('#personModal').close();await loadSupabasePersons();await loadSupabaseCoaches();await renderRemotePersons();renderCoaches();renderStructure();await openPersonAdmin(data,'access');
    if(sendInvite)showAppMessage('Persona creada e invitación enviada. El usuario establecerá su propia contraseña.');
  }catch(err){showAppMessage(`No se ha podido crear la Persona: ${err.message||err}`)}finally{if(submit){submit.disabled=false;submit.textContent='Crear persona'}}
}

async function savePersonAdminIdentity(form){
  if(!can('people.manage'))return;
  const p=dbPersons.find(x=>x.id===selectedPersonAdminId);if(!p)return;const fd=new FormData(form),btn=form.querySelector('button[type="submit"]');btn.disabled=true;btn.textContent='Guardando…';
  try{const newEmail=String(fd.get('email')||'').trim().toLowerCase(),emailConfirm=String(fd.get('emailConfirm')||'').trim().toLowerCase();const emailError=validateRepeatedEmail(newEmail,emailConfirm,{required:!!newEmail});if(emailError)throw new Error(emailError);if(p.auth_user_id&&!newEmail)throw new Error('Una Persona con cuenta de acceso no puede quedarse sin correo.');regPeopleValidateAdminDocument(fd);
    const proofState=$('#personAdminProofState')?.dataset.estado||'desconocido';
    if(proofState==='desconocido')throw new Error('No se puede consultar el estado de acreditación de la Persona. Actualiza el panel antes de guardar.');
    if(proofState==='aceptado'&&(
      String(fd.get('firstName')||'').trim()!==String(p.nombre||'')||
      String(fd.get('lastName1')||'').trim()!==String(p.primer_apellido||'')||
      String(fd.get('lastName2')||'').trim()!==String(p.segundo_apellido||'')||
      String(fd.get('birth')||'')!==String(p.fecha_nacimiento||'')||
      String(fd.get('documentType')||'dni')!==form.dataset.originalDocumentType||
      normDni(fd.get('documentNumber'))!==form.dataset.originalDocumentNumber
    ))throw new Error('REG_PEOPLE_REVOKE_PROOF_BEFORE_IDENTITY_CHANGE');
    if(newEmail!==String(p.email_contacto||'').trim().toLowerCase()&&newEmail){await invokeAccessManager({action:'change_person_email',persona_id:p.id,new_email:newEmail})}
    const {error}=await sb.rpc('reg_people_guardar_persona_documento_admin_v1',{p_persona_id:p.id,p_nombre:String(fd.get('firstName')||'').trim(),p_primer_apellido:String(fd.get('lastName1')||'').trim(),p_segundo_apellido:String(fd.get('lastName2')||'').trim()||null,p_email:newEmail||null,p_telefono:String(fd.get('phone')||'').trim()||null,p_fecha_nacimiento:String(fd.get('birth')||'')||null,p_activo:fd.get('active')==='yes',p_tipo:String(fd.get('documentType')||'dni'),p_numero:normDni(fd.get('documentNumber'))||null});if(error)throw error;await loadSupabasePersons();await openPersonAdmin(p.id,'identity');renderPersons();
  }catch(err){const m=String(err.message||err);showAppMessage(m.includes('REG_PEOPLE_REVOKE_PROOF_BEFORE_')?'Antes de modificar una identidad ya acreditada, revoca expresamente la acreditación desde este mismo panel (con motivo) y después guarda los nuevos datos.':`No se ha podido guardar la Persona: ${m}`)}finally{btn.disabled=false;btn.textContent='Guardar identidad'}
}
async function savePersonAdminRoles(){
  if(!can('people.manage'))return;
  const p=dbPersons.find(x=>x.id===selectedPersonAdminId);if(!p)return;const b=$('#savePersonRoles'),feedback=$('#personRoleSaveFeedback');b.disabled=true;b.textContent='Guardando…';if(feedback){feedback.hidden=true;feedback.textContent=''}
  try{
    const wantsCoach=$('#personRoleCoach').checked;
    const args={p_persona_id:p.id,p_administrador:$('#personRoleAdmin').checked,p_club:$('#personRoleClub').checked,p_entrenador:wantsCoach,p_jugador:null};const {error}=await sb.rpc('actualizar_perfiles_persona_admin',args);if(error)throw error;
    let message='Perfiles actualizados correctamente.';
    if(wantsCoach&&p.fecha_nacimiento){const d=new Date();d.setFullYear(d.getFullYear()-18);if(p.fecha_nacimiento>d.toISOString().slice(0,10)){const {data}=await sb.from('autorizaciones_menor').select('estado,tutor_persona_id').eq('persona_menor_id',p.id).eq('tipo','entrenador_menor').in('estado',['pendiente','aceptada']).maybeSingle();if(data?.estado==='pendiente'){let tutorName='su tutor';const tp=dbPersons.find(x=>x.id===data.tutor_persona_id);if(tp)tutorName=remotePersonName(tp);message=`Perfil Entrenador añadido. Pendiente de autorización de ${tutorName}.`}else if(data?.estado==='aceptada')message='Perfil Entrenador activo y autorización del tutor vigente.'}}
    await loadSupabasePersons();await loadSupabaseCoaches();await openPersonAdmin(p.id,'access');renderPersons();renderCoaches();renderStructure();
    const f=$('#personRoleSaveFeedback');if(f){f.textContent=message;f.hidden=false;f.className='success-box'}
  }catch(err){showAppMessage(`No se han podido actualizar los perfiles: ${err.message||err}`)}finally{b.disabled=false;b.textContent='Guardar perfiles'}
}
async function linkPersonAuth(){if(!can('people.manage'))return;const p=dbPersons.find(x=>x.id===selectedPersonAdminId);if(!p)return;try{const {error}=await sb.rpc('vincular_auth_persona_por_email_admin',{p_persona_id:p.id});if(error)throw error;await loadSupabasePersons();await openPersonAdmin(p.id,'access');renderPersons()}catch(err){showAppMessage(`No se ha podido vincular la cuenta: ${err.message||err}`)}}


async function loadEconomicConfigs(){
  if(!sb||!can('economy.config.manage')||!dbContextSeason())return [];
  const {data,error}=await sb.from('configuracion_economica_equipo').select('id,temporada_id,equipo_id,importe_inscripcion,admite_fraccionamiento,requiere_pago_ficha,observaciones').eq('temporada_id',dbContextSeason().id);
  if(error)throw error;dbEconomicConfigs=data||[];return dbEconomicConfigs;
}
function renderEconomicTeamConfig(){
  const body=$('#economicTeamsTable');if(!body)return;
  if(!can('economy.config.manage')){body.innerHTML='<tr><td colspan="6">Sin acceso a configuración económica.</td></tr>';return}
  loadEconomicConfigs().then(()=>{
    body.innerHTML=sortTeamsByCategoryAge(dbSeasonTeams(),true).map(t=>{const c=dbEconomicConfigs.find(x=>x.equipo_id===t.id);return `<tr><td><strong>${esc(t.name)}</strong><div class="meta">${esc(dbCategoryName(t.categoryId))}</div></td><td>${c?moneyEUR(c.importe_inscripcion):'Sin configurar'}</td><td>${c?(c.admite_fraccionamiento?'Sí':'No'):'—'}</td><td>${c?(c.requiere_pago_ficha?'Sí':'No'):'—'}</td><td><span class="status ${c&&(!c.requiere_pago_ficha||Number(c.importe_inscripcion)>0)?'complete':'pending'}">${c&&(!c.requiere_pago_ficha||Number(c.importe_inscripcion)>0)?'Configurado':'Pendiente'}</span></td><td><button class="secondary tiny edit-economic-config" data-id="${t.id}">${c?'Editar':'Configurar'}</button></td></tr>`}).join('');
    $$('.edit-economic-config').forEach(b=>b.onclick=()=>openEconomicConfig(b.dataset.id));
  }).catch(err=>{body.innerHTML=`<tr><td colspan="6">No se pudo cargar la configuración: ${esc(err.message||err)}</td></tr>`});
}
function openEconomicConfig(teamId){
  if(!can('economy.config.manage'))return;selectedEconomicTeamId=teamId;const t=dbTeams.find(x=>x.id===teamId),c=dbEconomicConfigs.find(x=>x.equipo_id===teamId),f=$('#economicConfigForm');if(!t||!f)return;
  $('#economicConfigTitle').textContent=t.name;f.elements.amount.value=c?.importe_inscripcion??'';f.elements.installments.value=c?.admite_fraccionamiento===false?'no':'yes';f.elements.required.value=c?.requiere_pago_ficha===false?'no':'yes';f.elements.notes.value=c?.observaciones||'';$('#economicConfigModal').showModal();
}
async function saveEconomicConfig(form){
  if(!selectedEconomicTeamId||!can('economy.config.manage'))return;
  const fd=new FormData(form),amount=Number(fd.get('amount'));
  if(!Number.isFinite(amount)||amount<0){showAppMessage('Indica un importe válido.');return}
  const teamId=selectedEconomicTeamId;
  const args={p_equipo_id:teamId,p_importe_inscripcion:amount,p_admite_fraccionamiento:fd.get('installments')==='yes',p_requiere_pago_ficha:fd.get('required')==='yes',p_observaciones:String(fd.get('notes')||'').trim()||null};
  const btn=form.querySelector('button[type="submit"]');if(btn){btn.disabled=true;btn.textContent='Guardando…'}
  const perfStart=performance.now();
  let rpcMs=0,refreshMs=0;
  try{
    const rpcStart=performance.now();
    const {error}=await sb.rpc('configurar_economia_equipo',args);
    rpcMs=Math.round(performance.now()-rpcStart);
    if(error)throw error;

    const refreshStart=performance.now();
    await loadEconomicConfigs();
    const freshConfig=dbEconomicConfigs.find(x=>x.equipo_id===teamId)||null;
    if(Array.isArray(remoteClubPlayers)){
      remoteClubPlayers.forEach(p=>{
        if(p?.assignment?.equipo_id===teamId)p.economicConfig=freshConfig;
      });
    }
    if(Array.isArray(remoteFamilyPlayers)){
      remoteFamilyPlayers.forEach(p=>{
        if(p?.assignment?.equipo_id===teamId)p.economicConfig=freshConfig;
      });
    }
    renderEconomicTeamConfig();
    refreshMs=Math.round(performance.now()-refreshStart);

    $('#economicConfigModal').close();
    await showAppConfirm({mode:'info',tone:'success',eyebrow:'ECONOMÍA',title:'Configuración guardada',message:'La configuración económica del equipo se ha guardado correctamente.',confirmLabel:'Aceptar'});
    console.info('[Yebenes][PERF] Economía equipo',{
      team_id:teamId,
      rpc_ms:rpcMs,
      refresh_ms:refreshMs,
      total_ms:Math.round(performance.now()-perfStart)
    });
  }catch(err){
    console.error('[Yebenes][PERF] Economía equipo ERROR',{
      team_id:teamId,
      rpc_ms:rpcMs,
      refresh_ms:refreshMs,
      total_ms:Math.round(performance.now()-perfStart),
      error:String(err?.message||err)
    });
    showAppMessage(`No se ha podido guardar la configuración: ${err.message||err}`)
  }finally{
    if(btn){btn.disabled=false;btn.textContent='Guardar configuración'}
  }
}
function renderEconomicPlayerCurrent(v){const box=$('#economicPlayerCurrent');if(box)box.innerHTML=economicSummaryHtml(v)}
function openEconomicPlayer(){setAdminPlayerTab('economic')}
async function closeEconomicPlayerAndReturn(){setAdminPlayerTab('summary')}
async function refreshEconomicPlayerModal(){await renderRemoteClub();if(canUseFastFichas()){fichasDetailStale=true;await openFastFichasDetail(selectedEconomicPlayerId||selectedRemotePlayerId);return}const v=fichasDetailFor(selectedEconomicPlayerId)||fichasDetailFor(selectedRemotePlayerId);if(v){selectedRemotePlayerId=v.id;selectedEconomicPlayerId=v.id;populateEconomicPlayerTab();updateAdminTabAlerts(v);$('#adminFederationReadiness').innerHTML=readinessProgressHtml(v)}}
async function saveClubberIds(){if(!can('economy.payments.manage'))return;const v=fichasDetailFor(selectedEconomicPlayerId),f=$('#economicPlayerForm');if(!v)return;const b=$('#saveClubberIds');b.disabled=true;b.textContent='Guardando…';try{const {error}=await sb.rpc('actualizar_vinculos_clubber',{p_jugador_id:v.id,p_clubber_deportista_id:f.elements.clubberPlayerId.value.trim()||null,p_tutor_persona_id:v.representation?.representante_persona_id||null,p_clubber_tutor_id:f.elements.clubberTutorId.value.trim()||null});if(error)throw error;await refreshEconomicPlayerModal()}catch(err){showAppMessage(`No se han podido guardar los IDs Cluber: ${err.message||err}`)}finally{b.disabled=false;b.textContent='Guardar IDs Cluber'}}
async function registerEconomicPayment(){if(!can('economy.payments.manage'))return;const v=fichasDetailFor(selectedEconomicPlayerId),f=$('#economicPlayerForm');if(!v)return;const amount=Number(f.elements.paymentAmount.value);if(!Number.isFinite(amount)||amount<=0){showAppMessage('Indica un importe mayor que cero.');return}const requestedMethod=f.elements.paymentMethod.value;const allowed=PAYMENT_FEATURES.manualMethods.some(m=>m.enabled&&m.value===requestedMethod);if(!allowed||requestedMethod!=='efectivo'){showAppMessage('Actualmente solo se permite registrar manualmente pagos en efectivo. Los pagos de Cluber se incorporarán mediante importación.');return}const b=$('#registerEconomicPayment');b.disabled=true;b.textContent='Registrando…';try{const {error}=await sb.rpc('registrar_pago_inscripcion',{p_inscripcion_id:v.inscription.id,p_importe:amount,p_metodo:'efectivo',p_fecha_pago:f.elements.paymentDate.value||isoToday(),p_referencia_externa:f.elements.paymentReference.value.trim()||null,p_clubber_pago_id:null,p_observaciones:f.elements.paymentNotes.value.trim()||null});if(error)throw error;await refreshEconomicPlayerModal();await showAppConfirm({mode:'info',tone:'success',eyebrow:'ECONOMÍA',title:'Pago registrado',message:`Se ha registrado correctamente un pago de ${moneyEUR(amount)}.`,confirmLabel:'Aceptar'})}catch(err){await showAppConfirm({mode:'info',tone:'warning',eyebrow:'ECONOMÍA',title:'No se ha podido registrar el pago',message:String(err.message||err),confirmLabel:'Cerrar'})}finally{b.disabled=false;b.textContent='Registrar pago en efectivo'}}
async function setClubberInstallments(valid){if(!can('economy.payments.manage'))return;const v=fichasDetailFor(selectedEconomicPlayerId);if(!v)return;const confirmed=await showAppConfirm({eyebrow:'ECONOMÍA',title:valid?'Validar fraccionamiento Cluber':'Revocar validación Cluber',message:valid?'Confirma que el club ha verificado en Cluber la domiciliación/fraccionamiento de las cuotas.':'Se revocará la validación del fraccionamiento Cluber para esta inscripción.',confirmLabel:valid?'Validar':'Revocar',cancelLabel:'Cancelar',tone:valid?'default':'warning'});if(!confirmed)return;try{const {error}=await sb.rpc('validar_fraccionamiento_clubber',{p_inscripcion_id:v.inscription.id,p_validado:valid,p_observaciones:null});if(error)throw error;await refreshEconomicPlayerModal();await showAppConfirm({mode:'info',tone:'success',eyebrow:'ECONOMÍA',title:valid?'Fraccionamiento validado':'Validación revocada',message:valid?'La domiciliación/fraccionamiento Cluber ha quedado validada.':'La validación del fraccionamiento Cluber ha sido revocada.',confirmLabel:'Aceptar'})}catch(err){await showAppConfirm({mode:'info',tone:'warning',eyebrow:'ECONOMÍA',title:'No se ha podido actualizar el fraccionamiento',message:String(err.message||err),confirmLabel:'Cerrar'})}}
let selectedRffmTeamId=null;
let rffmResultsByTeam=new Map();
let rffmLastBulkUpdate=null;
let rffmLastCoachRefresh=null;
function rffmIntegrationFor(teamId){return dbFederationIntegrations.find(x=>x.equipo_id===teamId&&x.proveedor==='RFFM')||null}
function rffmConfigState(x){if(!x)return '<span class="status pending">Sin configurar</span>';if(x.ultima_validacion_ok===true)return '<span class="status complete">Verificado</span>';if(x.ultima_validacion_ok===false)return '<span class="status returned">Error</span>';return '<span class="status pending">Sin verificar</span>'}
function rffmGameTypeLabel(v){return ({'1':'F11','2':'F7','4':'F5'}[String(v)]||String(v||'—'))}
async function invokeRffm(body){
  const {data,error}=await withTimeout(sb.functions.invoke('rffm-resultados',{body}),15000,'No se ha podido contactar con RFFM en 15 segundos. Puedes volver a intentarlo.');
  if(error){
    let detail='';
    try{const ctx=error.context;if(ctx&&typeof ctx.json==='function'){const payload=await ctx.json();detail=payload?.message||payload?.error||payload?.code||''}}catch{}
    const e=new Error(detail||error.message||'Error al invocar RFFM');e.cause=error;throw e;
  }
  if(data?.ok===false||data?.error){const e=new Error(data?.message||data?.error||'Error RFFM');e.code=data?.code;e.phase=data?.phase;throw e}
  return data
}
function rffmAgeLabel(value,prefix='Actualizado'){if(!value)return '';const dt=new Date(value),ms=Date.now()-dt.getTime();if(!Number.isFinite(ms))return '';const min=Math.max(0,Math.round(ms/60000));if(min<2)return `${prefix} ahora`;if(min<60)return `${prefix} hace ${min} min`;const h=Math.round(min/60);if(h<24)return `${prefix} hace ${h} h`;const d=Math.round(h/24);if(d===1)return `${prefix} ayer · ${dt.toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'})}`;return `${prefix} hace ${d} días`}
function rffmCacheAgeLabel(value){return rffmAgeLabel(value,'Actualizado')}
function rffmConsultAgeLabel(value){return rffmAgeLabel(value,'Consultado')}
function rffmRelativeAge(value){const label=rffmAgeLabel(value,'');return label.trim().replace(/^hace /,'hace ').replace(/^ayer/,'ayer').replace(/^ahora$/,'ahora')}
async function loadRffmCachedResults(){
  if(!canAny('rffm.results.read_all','rffm.results.read_assigned'))return;
  const allowed=rffmAllowedTeamIds();
  const integrations=dbFederationIntegrations.filter(x=>x.proveedor==='RFFM'&&x.activo&&(!allowed||allowed.has(x.equipo_id))),ids=integrations.map(x=>x.id);if(!ids.length)return;
  const season=dbContextSeason();
  const bulkPromise=can('rffm.results.read_all')&&season?.id?sb.from('rffm_actualizaciones_generales').select('id,temporada_id,finalizado_at,equipos_total,equipos_ok,equipos_error,estado').eq('temporada_id',season.id).order('finalizado_at',{ascending:false}).limit(1).maybeSingle():Promise.resolve({data:null,error:null});
  const [{data:states,error},bulk]=await Promise.all([sb.from('rffm_resultados_estado').select('integracion_id,ultimo_snapshot_id,ultimo_intento_at,ultimo_exito_at,ultimo_error').in('integracion_id',ids),bulkPromise]);if(error)throw error;if(bulk?.error)throw bulk.error;rffmLastBulkUpdate=bulk?.data||null;
  const snapshotIds=(states||[]).map(x=>x.ultimo_snapshot_id).filter(Boolean);let snapshots=[];
  if(snapshotIds.length){const q=await sb.from('rffm_resultados_snapshots').select('id,payload,obtenido_at').in('id',snapshotIds);if(q.error)throw q.error;snapshots=q.data||[]}
  const snapById=new Map(snapshots.map(x=>[x.id,x])),integrationById=new Map(integrations.map(x=>[x.id,x]));
  for(const st of states||[]){const integ=integrationById.get(st.integracion_id),snap=snapById.get(st.ultimo_snapshot_id);if(!integ||!snap?.payload)continue;rffmResultsByTeam.set(integ.equipo_id,{...snap.payload,_cache:{obtenidoAt:snap.obtenido_at,ultimoExitoAt:st.ultimo_exito_at,ultimoIntentoAt:st.ultimo_intento_at,ultimoError:st.ultimo_error}})}
}
async function reconcileRffmTimeout(teamId,startedAt){
  const integration=rffmIntegrationFor(teamId);if(!integration?.id)return false;
  const startedMs=new Date(startedAt).getTime();
  for(let attempt=0;attempt<2;attempt++){
    if(attempt)await new Promise(resolve=>setTimeout(resolve,1800));
    const {data:state,error}=await sb.from('rffm_resultados_estado').select('ultimo_snapshot_id,ultimo_exito_at,ultimo_intento_at,ultimo_error').eq('integracion_id',integration.id).maybeSingle();
    if(error||!state?.ultimo_snapshot_id)continue;
    const successMs=new Date(state.ultimo_exito_at||0).getTime();
    if(!Number.isFinite(successMs)||successMs<startedMs)continue;
    const {data:snap,error:snapErr}=await sb.from('rffm_resultados_snapshots').select('payload,obtenido_at').eq('id',state.ultimo_snapshot_id).maybeSingle();
    if(snapErr||!snap?.payload)continue;
    rffmResultsByTeam.set(teamId,{...snap.payload,_cache:{obtenidoAt:snap.obtenido_at,ultimoExitoAt:state.ultimo_exito_at,ultimoIntentoAt:state.ultimo_intento_at,ultimoError:null}});
    return true;
  }
  return false;
}
async function openRffmResultsView(){if(!canAny('rffm.results.read_all','rffm.results.read_assigned'))return;if(currentRole==='coach'&&!dbCoachesLoaded)await loadSupabaseCoaches();const dialog=$('#rffmResultsModal');const title=dialog?.querySelector('.app-modal__identity h2'),subtitle=dialog?.querySelector('.app-modal__identity .app-modal__subtitle');if(title)title.textContent=currentRole==='coach'?'Resultados de mis equipos':'Resultados del club';if(subtitle)subtitle.textContent=currentRole==='coach'?'Información RFFM de tus equipos asignados':'Equipos configurados de la temporada de contexto';const refresh=$('#rffmRefreshAll');if(refresh)refresh.textContent=currentRole==='coach'?'Actualizar mis equipos':'Actualizar todos';ModalUI.open(dialog);const out=$('#rffmResultsContent');try{if(out)out.innerHTML='<div class="info-card">Cargando última información guardada…</div>';await loadRffmCachedResults();renderRffmResults()}catch(err){console.error('Carga caché RFFM',err);renderRffmResults();if(out&&!out.innerHTML)out.innerHTML=`<div class="info-card"><strong>No se ha podido cargar la última información guardada.</strong><br><span>${esc(String(err?.message||err))}</span></div>`}}
function renderRffmStructure(){
  const list=$('#rffmTeamConfigList'),out=$('#rffmResultsContent');if(!dbStructureLoaded)return;if(!list){renderRffmResults();return;}
  const teams=sortTeamsByCategoryAge(dbSeasonTeams(),true);const canConfigure=can('rffm.config.manage');
  list.innerHTML=teams.map(t=>{const x=rffmIntegrationFor(t.id);return `<article class="rffm-config-card"><div><strong>${esc(t.name)}</strong><span>${esc(dbCategoryName(t.categoryId))} · ${esc(t.modality||'—')}</span></div><div class="rffm-config-params">${x?`Temp. <b>${esc(x.config?.season_id||'22')}</b> · Comp. <b>${esc(x.competition_id)}</b> · Grupo <b>${esc(x.group_id)}</b> · ${esc(rffmGameTypeLabel(x.game_type))}${x.external_team_id?` · ID ${esc(x.external_team_id)}`:''}`:'Sin parámetros RFFM'}</div><div class="rffm-config-actions">${rffmConfigState(x)}${canConfigure?`<button type="button" class="secondary tiny rffm-configure" data-team="${esc(t.id)}">Configurar</button>`:''}${x?.activo?`<button type="button" class="secondary tiny rffm-team-refresh" data-team="${esc(t.id)}">Consultar</button>`:''}</div></article>`}).join('')||'<div class="info-card">No hay equipos en la temporada de contexto.</div>';
  $$('.rffm-configure').forEach(b=>b.onclick=()=>openRffmConfig(b.dataset.team));
  $$('.rffm-team-refresh').forEach(b=>b.onclick=()=>loadRffmTeam(b.dataset.team,true));
  if(out&&!out.innerHTML)out.innerHTML='<div class="info-card">Los resultados se mostrarán para los equipos con RFFM configurada. Pulsa “Actualizar resultados”.</div>';
  const configured=teams.filter(t=>rffmIntegrationFor(t.id)?.activo).length;$('#rffmStructureStatus').textContent=`${configured}/${teams.length} equipos configurados`;
}
function openRffmConfig(teamId){
  if(!can('rffm.config.manage'))return;selectedRffmTeamId=teamId;const t=dbTeams.find(x=>x.id===teamId),x=rffmIntegrationFor(teamId),f=$('#rffmConfigForm');if(!t||!f)return;f.reset();
  $('#rffmConfigTitle').textContent=t.name;$('#rffmConfigSeason').textContent=`${dbContextSeason()?.name||''} · ${dbCategoryName(t.categoryId)}`;
  f.elements.rffm_season_id.value=x?.config?.season_id||'22';f.elements.competition_id.value=x?.competition_id||'';f.elements.group_id.value=x?.group_id||'';f.elements.game_type.value=x?.game_type||(t.modality==='F11'?'1':t.modality==='F7'?'2':'4');f.elements.external_team_id.value=x?.external_team_id||'';f.elements.activo.value=x?.activo===false?'no':'yes';
  $('#rffmValidationHint').textContent=x?.ultima_validacion_at?`Última prueba: ${new Date(x.ultima_validacion_at).toLocaleString('es-ES')} · ${x.ultima_validacion_ok?'Correcta':'Error'}${x.ultima_validacion_mensaje?' · '+x.ultima_validacion_mensaje:''}`:'Todavía no se ha probado esta configuración.';$('#rffmConfigModal').showModal();
}
async function saveRffmConfig(form,{test=false}={}){
  if(!selectedRffmTeamId||!can('rffm.config.manage'))return null;
  const fd=new FormData(form),existing=rffmIntegrationFor(selectedRffmTeamId);
  const row={equipo_id:selectedRffmTeamId,proveedor:'RFFM',config:{season_id:String(fd.get('rffm_season_id')||'').trim()},competition_id:String(fd.get('competition_id')||'').trim(),group_id:String(fd.get('group_id')||'').trim(),game_type:String(fd.get('game_type')||'').trim(),external_team_id:String(fd.get('external_team_id')||'').trim()||null,activo:fd.get('activo')==='yes'};
  if(!row.config.season_id||!row.competition_id||!row.group_id||!row.game_type)throw new Error('Completa temporada RFFM, competición, grupo y tipo de juego.');
  const query=existing
    ? sb.from('equipo_integraciones_federacion').update({...row,ultima_validacion_at:test?new Date().toISOString():null,ultima_validacion_ok:null,ultima_validacion_mensaje:test?'Validación en curso':null}).eq('id',existing.id).select().single()
    : sb.from('equipo_integraciones_federacion').insert(row).select().single();
  const {data,error}=await withTimeout(query,10000,'No se ha podido guardar la configuración RFFM en 10 segundos. Puedes volver a intentarlo.');
  if(error)throw error;
  const idx=dbFederationIntegrations.findIndex(x=>x.equipo_id===selectedRffmTeamId&&x.proveedor==='RFFM');
  if(idx>=0)dbFederationIntegrations[idx]=data;else dbFederationIntegrations.push(data);
  return data;
}
async function persistRffmValidation(teamId,ok,message){
  if(!teamId||!can('rffm.config.manage'))return null;
  const existing=rffmIntegrationFor(teamId);
  if(!existing?.id)throw new Error('Guarda primero la configuración RFFM antes de validarla.');
  const patch={ultima_validacion_at:new Date().toISOString(),ultima_validacion_ok:!!ok,ultima_validacion_mensaje:String(message||'').trim()||null};
  const query=sb.from('equipo_integraciones_federacion').update(patch).eq('id',existing.id).select().single();
  const {data,error}=await withTimeout(query,10000,'La prueba RFFM terminó, pero no se pudo guardar su estado de validación en 10 segundos.');
  if(error)throw error;
  const idx=dbFederationIntegrations.findIndex(x=>x.id===existing.id);
  if(idx>=0)dbFederationIntegrations[idx]=data;
  return data;
}
async function verifyRffmConnection(teamId,status){
  ModalUI.setStatus(status,{tone:'neutral',title:'Comprobando conexión',message:'Consultando RFFM con los parámetros guardados…'});
  try{
    const data=await invokeRffm({action:'validate',team_id:teamId,force:true});
    const message=`${data.teamName||'Equipo localizado'}${data.classification?.position?` · ${data.classification.position}.º`:''}`;
    await persistRffmValidation(teamId,true,message);
    renderStructure();fillTeamRffmPane(teamId);
    ModalUI.setStatus(status,{tone:'success',title:'Conexión verificada',message});
    ModalUI.setActionEnabled($('#consultTeamRffm'),true);
    return {ok:true,data};
  }catch(err){
    const message=String(err.message||err);
    try{if(rffmIntegrationFor(teamId)?.id)await persistRffmValidation(teamId,false,message)}catch(persistErr){console.warn('No se pudo persistir el error de validación RFFM',persistErr)}
    renderStructure();fillTeamRffmPane(teamId);
    ModalUI.setStatus(status,{tone:'danger',title:err?.code==='TIMEOUT'?'Tiempo de espera agotado':'Error de verificación',message:`La configuración se ha guardado, pero no se ha podido verificar: ${message}`});
    ModalUI.setActionEnabled($('#consultTeamRffm'),false,'Primero valida correctamente la conexión RFFM.');
    return {ok:false,error:err};
  }
}
async function testRffmCurrent(){
  const f=$('#rffmConfigForm');try{await saveRffmConfig(f);const data=await invokeRffm({action:'validate',team_id:selectedRffmTeamId});await loadSupabaseStructure();renderStructure();openRffmConfig(selectedRffmTeamId);$('#rffmValidationHint').textContent=`Conexión correcta · ${data.teamName||'equipo localizado'}${data.classification?.position?` · ${data.classification.position}.º`:''}`;}catch(err){await loadSupabaseStructure().catch(()=>{});renderStructure();openRffmConfig(selectedRffmTeamId);$('#rffmValidationHint').textContent=`Error de validación: ${err.message||err}`;}
}
function rffmLogoHtml(url,alt=''){return url?`<img class="rffm-team-logo" src="${esc(url)}" alt="${esc(alt)}" loading="lazy" />`:''}
function rffmMatchHtml(m,title){if(!m)return `<div class="rffm-empty">${title}: sin datos.</div>`;const dt=rffmPdfMatchDate(m),today=new Date();today.setHours(0,0,0,0);const marker=m.score?`${esc(m.score[0])} - ${esc(m.score[1])}`:(dt&&dt<today?'RESULTADO PDTE. RFFM':'VS');return `<div class="rffm-fixture"><div class="rffm-fixture-meta"><b>${title}</b><span>J${esc(m.jornada||'?')} · ${esc(m.date||'')}${m.time?' · '+esc(m.time):''}</span></div><div class="rffm-fixture-row"><span class="rffm-side">${rffmLogoHtml(m.homeLogo,m.home)}<span>${esc(m.home||'')}</span></span><strong>${marker}</strong><span class="rffm-side rffm-side--away"><span>${esc(m.away||'')}</span>${rffmLogoHtml(m.awayLogo,m.away)}</span></div>${m.place?`<div class="rffm-place">${esc(m.place)}</div>`:''}</div>`}
function rffmClassificationHtml(c){if(!c?.position)return '<div class="rffm-empty">Clasificación no localizada.</div>';return `<div class="rffm-standing"><b>${esc(c.position)}.º</b><span>${c.points!=null?esc(c.points)+' pts':''}${c.played!=null?' · '+esc(c.played)+' PJ':''}</span></div><div class="rffm-mini-head"><span>POS</span><span>EQUIPO</span><span>PJ</span><span>PTS</span></div>${(c.context||[]).map(r=>`<div class="rffm-mini-row ${Number(r.position)===Number(c.position)?'current':''}"><span>${esc(r.position)}.º</span><span class="team">${rffmLogoHtml(r.logo,r.team)}<span>${esc(r.team||'')}</span></span><span>${r.played??''}</span><span><b>${r.points??''}</b></span></div>`).join('')}`}
let rffmBulkRefreshing=false;
const rffmScorerPhotoCache=new Map();
const RFFM_CATEGORY_ORDER=['AFICIONADO','JUVENIL','CADETE','INFANTIL','ALEVIN','BENJAMIN','PREBENJAMIN','DEBUTANTE','VETERANOS'];
function normalizeRffmText(value){
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g,' ')
    .trim();
}
function rffmCategoryLabelFromName(name,code=''){
  const raw=normalizeRffmText(name);
  if(/VETERAN/.test(raw)||/VET/.test(normalizeRffmText(code)))return 'VETERANOS';
  if(/SENIOR|AFICIONADO/.test(raw))return 'AFICIONADO';
  if(/JUVENIL/.test(raw))return 'JUVENIL';
  if(/CADETE/.test(raw))return 'CADETE';
  if(/INFANTIL/.test(raw))return 'INFANTIL';
  if(/ALEVIN/.test(raw))return 'ALEVÍN';
  if(/BENJAMIN/.test(raw)&&!/PREBENJAMIN/.test(raw))return 'BENJAMÍN';
  if(/PREBENJAMIN/.test(raw))return 'PREBENJAMÍN';
  if(/CHUPET|DEBUT/.test(raw))return 'DEBUTANTE';
  return name||'SIN CATEGORÍA';
}
function rffmFederationCategoryLabel(team){return rffmCategoryLabelFromName(dbCategoryName(team?.categoryId),team?.code)}
// Category ordering is the same as Resultados RFFM. Sort BEFORE pagination.
function sportingListSort(rows,describe){
  const collator=new Intl.Collator('es',{numeric:true,sensitivity:'base'});
  const ranked=rows.map((entry,index)=>{
    const fields=describe(entry),category=rffmCategoryLabelFromName(fields.category),team=String(fields.team||'');
    const noTeam=!team||/^(sin equipo|sin asignaci[oó]n|—|-)$/.test(team.trim().toLowerCase());
    return {entry,index,category,rank:rffmCategoryRank(category),team,noTeam,
      name:String(fields.name||''),id:String(fields.id||'')};
  });
  ranked.sort((a,b)=>a.rank-b.rank||collator.compare(a.category,b.category)||
    Number(a.noTeam)-Number(b.noTeam)||collator.compare(a.team,b.team)||
    collator.compare(a.name,b.name)||collator.compare(a.id,b.id)||a.index-b.index);
  return ranked.map(x=>x.entry);
}
function rffmCategoryRank(label){const n=normalizeRffmText(label);const ix=RFFM_CATEGORY_ORDER.indexOf(n);return ix>=0?ix:998}
function rffmCanUpdateTeam(teamId){
  if(can('rffm.results.update_all'))return true;
  if(!can('rffm.results.update_assigned'))return false;
  const allowed=rffmAllowedTeamIds();
  return !!allowed&&allowed.has(teamId);
}
function rffmAllowedTeamIds(){
  if(can('rffm.results.read_all'))return null;
  if(!can('rffm.results.read_assigned'))return new Set();
  const seasonId=dbContextSeason()?.id||dbActiveSeason()?.id||null;
  return new Set(activeProfileCoachAssignments().filter(a=>assignmentState(a)==='active'&&(!seasonId||dbTeams.find(t=>t.id===a.teamId)?.seasonId===seasonId)).map(a=>a.teamId));
}
function rffmCategoryGroups(){
  const allowed=rffmAllowedTeamIds();
  const teams=dbSeasonTeams().filter(t=>(!allowed||allowed.has(t.id))&&rffmIntegrationFor(t.id)?.activo),by=new Map();
  for(const t of teams){const label=rffmFederationCategoryLabel(t),key=normalizeRffmText(label);if(!by.has(key))by.set(key,{key,label,teams:[]});by.get(key).teams.push(t)}
  const groups=[...by.values()];
  for(const g of groups)g.teams.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'es',{numeric:true,sensitivity:'base'}));
  return groups.sort((a,b)=>rffmCategoryRank(a.label)-rffmCategoryRank(b.label)||a.label.localeCompare(b.label,'es'));
}
function rffmPersonKey(value){
  let s=String(value||'').trim();if(s.includes(',')){const [sur,...rest]=s.split(',');s=`${rest.join(' ')} ${sur}`}
  return normalizeRffmText(s).replace(/[^A-Z0-9 ]+/g,' ').split(/\s+/).filter(Boolean).sort((a,b)=>a.localeCompare(b)).join('|');
}
function rffmMatchedPlayer(teamId,scorerName){
  const key=rffmPersonKey(scorerName);if(!key)return null;
  const hits=(remoteClubPlayers||[]).filter(p=>p.active&&p.assignment?.equipo_id===teamId&&rffmPersonKey(p.name)===key);
  return hits.length===1?hits[0]:null;
}
async function rffmPlayerPhotoUrl(player){
  if(!player)return null;if(rffmScorerPhotoCache.has(player.id))return rffmScorerPhotoCache.get(player.id);
  const req=(player.requirements||[]).find(r=>r.codigo==='foto_jugador'),doc=req?currentFedDoc(player,req):null;
  if(!doc?.storage_path){rffmScorerPhotoCache.set(player.id,null);return null}
  try{const {data,error}=await sb.storage.from('documentacion-federativa').createSignedUrl(doc.storage_path,900);if(error)throw error;const url=data?.signedUrl||null;rffmScorerPhotoCache.set(player.id,url);return url}catch{rffmScorerPhotoCache.set(player.id,null);return null}
}
function rffmScorersHtml(teamId,scorers){
  const rows=(scorers||[]).slice(0,3);if(!rows.length)return '';
  return `<section class="rffm-scorers"><div class="rffm-scorers-title">MÁXIMOS GOLEADORES</div><div class="rffm-scorers-grid">${rows.map((s,i)=>`<div class="rffm-scorer"><span class="rffm-scorer-avatar" data-rffm-scorer-avatar data-team="${esc(teamId)}" data-scorer="${esc(s.player||'')}"><span aria-hidden="true">👤</span></span><span class="rffm-scorer-copy"><strong>${esc(s.player||'')}</strong><small>${esc(s.goals??0)} ${Number(s.goals)===1?'gol':'goles'}${Number(s.penalties)>0?` · ${esc(s.penalties)} pen.`:''}</small></span><b class="rffm-scorer-rank">${i+1}</b></div>`).join('')}</div></section>`;
}
async function hydrateRffmScorerPhotos(root=$('#rffmResultsContent')){
  if(!root)return;const nodes=[...root.querySelectorAll('[data-rffm-scorer-avatar]')];
  await Promise.all(nodes.map(async node=>{if(node.dataset.photoHydrated==='1')return;node.dataset.photoHydrated='1';const player=rffmMatchedPlayer(node.dataset.team,node.dataset.scorer);const url=await rffmPlayerPhotoUrl(player);if(url){node.innerHTML=`<img src="${esc(url)}" alt="${esc(player?.name||node.dataset.scorer||'Jugador')}" />`;node.classList.add('has-photo');const img=node.querySelector('img');if(img&&!img.complete)await new Promise(resolve=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',resolve,{once:true});setTimeout(resolve,2500)})}}));
}
function rffmCalendarQualityHtml(d){
  if(d?.error)return '<span class="rffm-quality rffm-quality--error" title="Error de consulta RFFM">● Error</span>';
  const c=d?.calendarCoverage;if(!c)return '<span class="rffm-quality rffm-quality--info" title="Snapshot anterior sin diagnóstico de calendario">● Sin diagnóstico</span>';
  const tone=c.quality==='warning'?'warning':c.quality==='ok'?'ok':'info';
  const detail=(c.issues||[]).join(' ')||`Jornadas consultadas: ${(c.queriedRounds||[]).join(', ')||'—'}`;
  return `<span class="rffm-quality rffm-quality--${tone}" title="${esc(detail)}">● ${esc(c.qualityLabel||'Calendario')}</span>`;
}
function rffmTeamCardHtml(t){
  const d=rffmResultsByTeam.get(t.id),loading=d?.loading===true,canUpdate=rffmCanUpdateTeam(t.id),disabled=rffmBulkRefreshing||loading||!canUpdate;
  const officialTeam=d?.teamName||d?.classification?.teamName||'';const competition=d?.competitionName||'',cacheLabel=rffmConsultAgeLabel(d?._cache?.ultimoExitoAt||d?._cache?.obtenidoAt),cacheWarn=d?._cache?.ultimoError&&d?._cache?.ultimoIntentoAt&&new Date(d._cache.ultimoIntentoAt)>new Date(d?._cache?.ultimoExitoAt||0),attemptLabel=cacheWarn?rffmAgeLabel(d._cache.ultimoIntentoAt,'Error al actualizar'):'';
  return `<article class="rffm-result-card" data-team="${esc(t.id)}"><header><div class="rffm-team-identity"><strong>${esc(t.name)}</strong>${officialTeam?`<span class="rffm-official-team">${esc(officialTeam)}</span>`:''}<span>${competition?esc(competition)+' · ':''}${esc(t.modality||'—')}${String(t.gender||'').toLowerCase()==='femenino'?' · Femenino':''}</span>${cacheLabel?`<small class="rffm-cache-time ${cacheWarn?'stale':''}">${esc(cacheWarn?`${attemptLabel} · última consulta correcta ${rffmRelativeAge(d?._cache?.ultimoExitoAt||d?._cache?.obtenidoAt)}`:cacheLabel)}</small>`:''}</div><div class="rffm-card-actions">${rffmConfigState(rffmIntegrationFor(t.id))}${rffmCalendarQualityHtml(d)}<button type="button" class="secondary tiny rffm-card-refresh" data-team="${esc(t.id)}" ${disabled?'disabled':''} aria-label="Actualizar resultados de ${esc(t.name)}">${loading?'Actualizando…':'Actualizar'}</button></div></header>${!d?'<div class="rffm-empty">Pendiente de consulta.</div>':loading?'<div class="rffm-empty">Consultando RFFM…</div>':d.error?`<div class="rffm-empty">${esc(d.error)}</div>`:`${rffmClassificationHtml(d.classification)}${rffmMatchHtml(d.lastMatch,'ÚLTIMO PARTIDO')}${rffmMatchHtml(d.nextMatch,'PRÓXIMO PARTIDO')}${rffmScorersHtml(t.id,d.scorers)}`}</article>`;
}
function rffmGeneralAgeLabel(value){const label=rffmCacheAgeLabel(value);return label?label.replace(/^Actualizado\s*/,'').replace(/^hace /,'hace '):''}
function rffmFreshnessSummary(){
  const teams=rffmCategoryGroups().flatMap(g=>g.teams),total=teams.length,success=[];
  for(const t of teams){const d=rffmResultsByTeam.get(t.id),v=d?._cache?.ultimoExitoAt||d?._cache?.obtenidoAt;if(v&&Number.isFinite(new Date(v).getTime()))success.push(new Date(v).getTime())}
  const missing=Math.max(0,total-success.length);if(!success.length)return {total,missing,text:`${total} ${total===1?'equipo':'equipos'} · Sin consultas guardadas`};
  const newest=new Date(Math.max(...success)).toISOString(),oldest=new Date(Math.min(...success)).toISOString(),newAge=rffmGeneralAgeLabel(newest),oldAge=rffmGeneralAgeLabel(oldest);
  let text;if(missing)text=`${total} ${total===1?'equipo':'equipos'} · Última consulta ${newAge} · ${missing} sin datos`;
  else if(newAge===oldAge)text=`${total} ${total===1?'equipo':'equipos'} · ${total===1?'Consultado':'Consultados'} ${newAge}`;
  else text=`${total} ${total===1?'equipo':'equipos'} · Última consulta ${newAge} · Más antiguo ${oldAge}`;
  return {total,missing,newest,oldest,text};
}
function updateRffmResultsHeader(override=''){
  const el=$('#rffmStructureStatus');if(!el)return;if(override){el.textContent=override;return}
  const freshness=rffmFreshnessSummary();let text=freshness.text;
  if(currentRole==='coach'&&rffmLastCoachRefresh?.at){const age=rffmGeneralAgeLabel(rffmLastCoachRefresh.at);if(rffmLastCoachRefresh.errors>0)text+=` · Actualización parcial: ${age} · ${rffmLastCoachRefresh.ok}/${rffmLastCoachRefresh.total}`;}
  if(currentRole!=='coach'&&rffmLastBulkUpdate){const b=rffmLastBulkUpdate,age=rffmGeneralAgeLabel(b.finalizado_at)||new Date(b.finalizado_at).toLocaleString('es-ES');const bulk=b.estado==='completa'?`Actualización general: ${age} · ${b.equipos_ok}/${b.equipos_total}`:b.estado==='parcial'?`Actualización general parcial: ${age} · ${b.equipos_ok}/${b.equipos_total}`:`Actualización general con error: ${age}`;text+=` · ${bulk}`}
  el.textContent=text;
}
async function persistRffmBulkSummary(total,ok,error){
  if(!can('rffm.results.update_all'))return null;
  const season=dbContextSeason();if(!season?.id)return null;const estado=error===0?'completa':ok===0?'error':'parcial';
  const row={temporada_id:season.id,equipos_total:total,equipos_ok:ok,equipos_error:error,estado,finalizado_at:new Date().toISOString()};
  const {data, error:dbError}=await sb.from('rffm_actualizaciones_generales').insert(row).select('id,temporada_id,finalizado_at,equipos_total,equipos_ok,equipos_error,estado').single();if(dbError)throw dbError;rffmLastBulkUpdate=data;return data;
}
function renderRffmResults(){
  const out=$('#rffmResultsContent');if(!out)return;const groups=rffmCategoryGroups();
  out.innerHTML=groups.map(g=>{const mods=[...new Set(g.teams.map(t=>t.modality).filter(Boolean))].join('/');return `<section class="rffm-category-group" data-rffm-category="${esc(g.label)}"><header class="rffm-category-head"><h3>${esc(g.label)}</h3><span>${g.teams.length} ${g.teams.length===1?'equipo':'equipos'}${mods?' · '+esc(mods):''}</span></header><div class="rffm-category-grid">${g.teams.map(rffmTeamCardHtml).join('')}</div></section>`}).join('')||'<div class="info-card">No hay equipos con integración RFFM activa en esta temporada.</div>';
  $$('.rffm-card-refresh',out).forEach(b=>b.onclick=()=>{if(!rffmBulkRefreshing)loadRffmTeam(b.dataset.team,true)});
  const all=$('#rffmRefreshAll');if(all)all.disabled=rffmBulkRefreshing;
  if(!rffmBulkRefreshing)updateRffmResultsHeader();
  hydrateRffmScorerPhotos(out);
}
async function loadRffmTeam(teamId,force=false,{deferRender=false}={}){
  if(!rffmCanUpdateTeam(teamId))return {ok:false,forbidden:true};
  const previous=rffmResultsByTeam.get(teamId),startedAt=new Date().toISOString();
  rffmResultsByTeam.set(teamId,{...(previous||{}),loading:true});if(!deferRender)renderRffmResults();
  try{
    const data=await invokeRffm({action:'team',team_id:teamId,force});
    const now=new Date().toISOString(),cache=data?._cache?{obtenidoAt:data._cache.obtenidoAt,ultimoExitoAt:now,ultimoIntentoAt:now,ultimoError:null}:previous?._cache;
    rffmResultsByTeam.set(teamId,{...data,_cache:cache});if(!deferRender)renderRffmResults();return {ok:true};
  }catch(err){
    if(err?.code==='TIMEOUT'){
      try{if(await reconcileRffmTimeout(teamId,startedAt)){if(!deferRender)renderRffmResults();return {ok:true,reconciled:true}}}
      catch(reconcileErr){console.warn('No se pudo reconciliar timeout RFFM',teamId,reconcileErr)}
    }
    const message=err?.code==='TIMEOUT'?'RFFM sigue procesando la consulta; actualización no confirmada todavía.':String(err?.message||err);
    if(previous)rffmResultsByTeam.set(teamId,{...previous,loading:false,_cache:{...(previous._cache||{}),ultimoIntentoAt:new Date().toISOString(),ultimoError:message}});
    else rffmResultsByTeam.set(teamId,{error:message});
    if(!deferRender)renderRffmResults();return {ok:false,error:err,pending:err?.code==='TIMEOUT'};
  }
}
async function loadAllRffm(){
  if(rffmBulkRefreshing||!canAny('rffm.results.update_all','rffm.results.update_assigned'))return;
  const ids=rffmCategoryGroups().flatMap(g=>g.teams.map(t=>t.id)),button=$('#rffmRefreshAll');
  let ok=0,errors=0,pending=0,done=0,next=0;
  const concurrency=Math.min(3,ids.length);
  const updateProgress=()=>{
    const active=Math.min(concurrency,Math.max(0,ids.length-done));
    updateRffmResultsHeader(`Actualizados ${done}/${ids.length}${active?` · ${active} en curso`:''}${pending?` · ${pending} pendientes`:''}`);
    if(button)button.textContent=`Actualizando ${done}/${ids.length}…`;
  };
  rffmBulkRefreshing=true;renderRffmResults();updateProgress();
  const worker=async()=>{
    while(true){
      const index=next++;if(index>=ids.length)return;
      const result=await loadRffmTeam(ids[index],true,{deferRender:true});
      if(result?.ok)ok++;else if(result?.pending)pending++;else errors++;
      done++;updateProgress();
    }
  };
  try{
    await Promise.all(Array.from({length:concurrency},()=>worker()));
    if(currentRole==='coach')rffmLastCoachRefresh={at:new Date().toISOString(),total:ids.length,ok,errors:errors+pending};
    else{
      try{await persistRffmBulkSummary(ids.length,ok,errors+pending)}
      catch(err){console.error('No se pudo guardar el resumen de actualización general RFFM',err);updateRffmResultsHeader(`Actualización terminada · ${ok} correctos · ${pending} pendientes · ${errors} con error · resumen no persistido`);return}
    }
  }finally{
    rffmBulkRefreshing=false;
    if(button){button.disabled=false;button.textContent=currentRole==='coach'?'Actualizar mis equipos':'Actualizar todos'}
    try{await loadRffmCachedResults()}catch(err){console.warn('No se pudo refrescar la caché RFFM al terminar',err)}
    renderRffmResults();
  }
}
function rffmPdfClassificationHtml(c){
  if(!c?.position)return '<div class="rffm-empty">Clasificación no localizada.</div>';
  const rows=c.all||c.context||[];
  return `<div class="rffm-standing"><b>${esc(c.position)}.º</b><span>${c.points!=null?esc(c.points)+' pts':''}${c.played!=null?' · '+esc(c.played)+' PJ':''}</span></div><div class="rffm-mini-head"><span>POS</span><span>EQUIPO</span><span>PJ</span><span>PTS</span></div>${rows.map(r=>`<div class="rffm-mini-row ${Number(r.position)===Number(c.position)?'current':''}"><span>${esc(r.position)}.º</span><span class="team">${rffmLogoHtml(r.logo,r.team)}<span>${esc(r.team||'')}</span></span><span>${r.played??''}</span><span><b>${r.points??''}</b></span></div>`).join('')}`;
}
function rffmPdfTeamHtml(t,d){
  const official=d?.teamName||d?.classification?.teamName||'',competition=d?.competitionName||'';
  return `<article class="rffm-result-card rffm-pdf-team-card"><header><div class="rffm-team-identity"><strong>${esc(t.name)}</strong>${official?`<span class="rffm-official-team">${esc(official)}</span>`:''}<span>${competition?esc(competition)+' · ':''}${esc(t.modality||'—')}${String(t.gender||'').toLowerCase()==='femenino'?' · Femenino':''}</span></div></header>${d?.error?`<div class="rffm-empty">${esc(d.error)}</div>`:`${rffmPdfClassificationHtml(d?.classification)}${rffmMatchHtml(d?.lastMatch,'ÚLTIMO PARTIDO')}${rffmMatchHtml(d?.nextMatch,'PRÓXIMO PARTIDO')}${rffmScorersHtml(t.id,d?.scorers)}`}</article>`;
}
function parseRffmPdfDate(m){
  const raw=String(m?.date||'');const x=raw.match(/(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);if(!x)return null;
  const tm=String(m?.time||'').match(/(\d{1,2}):(\d{2})/);if(!tm)return null;
  return new Date(+x[3],+x[2]-1,+x[1],+tm[1],+tm[2]);
}
function rffmPdfMatchDate(m){
  const raw=String(m?.date||'');const x=raw.match(/(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);if(!x)return null;
  const tm=String(m?.time||'').match(/(\d{1,2}):(\d{2})/);
  return new Date(+x[3],+x[2]-1,+x[1],tm?+tm[1]:12,tm?+tm[2]:0);
}
function rffmWeekendStart(dt){
  const d=new Date(dt.getFullYear(),dt.getMonth(),dt.getDate()),dow=d.getDay();
  const delta=dow===0?-2:dow===6?-1:dow===5?0:5-dow;
  d.setDate(d.getDate()+delta);return d;
}
function rffmAddDays(dt,n){const d=new Date(dt);d.setDate(d.getDate()+n);return d}
function rffmSameDay(a,b){return a&&b&&a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate()}
function rffmWeekendKey(dt){return rffmWeekendStart(dt).toISOString().slice(0,10)}
function rffmWeekendLabel(friday){
  const months=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'],sun=rffmAddDays(friday,2);
  return `${friday.getDate()}${friday.getMonth()!==sun.getMonth()?` DE ${months[friday.getMonth()]}`:''} – ${sun.getDate()} DE ${months[sun.getMonth()]} ${sun.getFullYear()}`;
}
function rffmScheduleTeamName(t,m,name){
  const appName=String(t.name||'').toUpperCase();
  return normalizeRffmText(name).includes('YEBENES')?appName:name;
}
function rffmScheduleRowHtml(item,mode){
  const {t,m,dt}=item,home=rffmScheduleTeamName(t,m,m.home||''),away=rffmScheduleTeamName(t,m,m.away||''),appName=String(t.name||'').toUpperCase();
  const teamCell=(n,logo)=>{const own=normalizeRffmText(n)===normalizeRffmText(appName);return `<span class="rffm-schedule-team ${own?'is-own':''}">${logo?rffmLogoHtml(logo,n):''}<span>${esc(n)}</span></span>`};
  const time=String(m.time||'').match(/\d{1,2}:\d{2}/)?.[0]||'—';
  const pastWithoutResult=!m.score&&dt&&dt<new Date(new Date().getFullYear(),new Date().getMonth(),new Date().getDate());
  const result=m.score?`${esc(m.score[0])} - ${esc(m.score[1])}`:(pastWithoutResult?'RESULTADO PDTE. RFFM':'VS');
  return `<div class="rffm-schedule-row rffm-schedule-row--score"><span>${esc(time)}</span><span>${teamCell(home,m.homeLogo)}</span><span class="rffm-schedule-result">${result}</span><span>${teamCell(away,m.awayLogo)}</span><span>${esc(m.place||'')}</span></div>`;
}
function rffmScheduleWeekPageHtml(teams,friday,{title,mode}){
  const monday=rffmAddDays(friday,3),teamRows=[],rests=[],pending=[];
  for(const t of teams){
    const d=rffmResultsByTeam.get(t.id)||{};
    const calendar=Array.isArray(d.calendarMatches)?d.calendarMatches:[d.lastMatch,d.nextMatch].filter(Boolean);
    const isRest=m=>/descansa/i.test(`${m?.home||''} ${m?.away||''} ${m?.opponent||''}`);
    const hasTime=m=>/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/.test(String(m?.time||''));
    const inWeekend=dt=>dt&&dt>=friday&&dt<monday;
    const rows=calendar.map(m=>({t,m,dt:rffmPdfMatchDate(m)})).filter(x=>inWeekend(x.dt));
    const scheduled=rows.filter(x=>!isRest(x.m)&&hasTime(x.m));
    const missingTime=rows.some(x=>!isRest(x.m)&&!hasTime(x.m));
    const explicitRest=rows.some(x=>isRest(x.m));
    const nextDate=rffmPdfMatchDate(d.nextMatch);
    const nextOutside=nextDate&&!inWeekend(nextDate);
    if(scheduled.length)teamRows.push(...scheduled);
    else if(missingTime)pending.push(t);
    else if(explicitRest||nextOutside)rests.push(t);
    else pending.push(t);
  }
  const seen=new Set(),items=teamRows.filter(x=>{const k=[x.t.id,x.dt.getTime(),x.m.matchId||'',x.m.home||'',x.m.away||''].join('|');if(seen.has(k))return false;seen.add(k);return true}).sort((a,b)=>a.dt-b.dt);
  const months=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'],days=[[5,'VIERNES'],[6,'SÁBADO'],[0,'DOMINGO']];
  const blocks=days.map(([dow,label])=>{const rows=items.filter(x=>x.dt.getDay()===dow);if(!rows.length)return '';const dt=rows[0].dt;return `<section class="rffm-schedule-day"><h2>${label}, ${dt.getDate()} DE ${months[dt.getMonth()]} ${dt.getFullYear()}</h2><div class="rffm-schedule-head rffm-schedule-head--score"><span>HORA</span><span>EQUIPO LOCAL</span><span>MARCADOR</span><span>EQUIPO VISITANTE</span><span>CAMPO</span></div>${rows.map(x=>rffmScheduleRowHtml(x,mode)).join('')}</section>`}).join('');
  const list=(label,arr,cls)=>arr.length?`<section class="rffm-schedule-status ${cls}"><h2>${label}</h2><div>${arr.map(t=>`<span>${esc(String(t.name||'').toUpperCase())}</span>`).join('')}</div></section>`:'';
  const restLabel=mode==='previous'?'DESCANSARON':'DESCANSAN';
  return `<section class="rffm-pdf-page rffm-pdf-schedule-page"><div class="rffm-schedule-poster"><header><img src="${esc(visualTheme.logo_url||DEFAULT_VISUAL_THEME.logo_url)}" alt="Escudo C.D. Los Yébenes San Bruno"><div><h1>C.D. LOS YÉBENES<br>SAN BRUNO</h1><p>${esc(title)}</p><small>${esc(rffmWeekendLabel(friday))}</small></div></header>${blocks||'<div class="rffm-schedule-empty">No hay partidos publicados para este fin de semana.</div>'}${list(restLabel,rests,'is-rest')}${list('PENDIENTE DE HORARIO',pending,'is-pending')}</div></section>`;
}
function rffmSchedulePagesHtml(teams){
  const now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const all=teams.flatMap(t=>{const d=rffmResultsByTeam.get(t.id)||{},calendar=Array.isArray(d.calendarMatches)?d.calendarMatches:[d.lastMatch,d.nextMatch].filter(Boolean);return calendar.map(m=>({t,m,dt:rffmPdfMatchDate(m)})).filter(x=>x.dt)});
  const pending=all.filter(x=>!x.m.score&&x.dt>=today).sort((a,b)=>a.dt-b.dt);
  const activeFriday=pending.length?rffmWeekendStart(pending[0].dt):rffmWeekendStart(today);
  const previousFriday=rffmAddDays(activeFriday,-7),nextFriday=rffmAddDays(activeFriday,7);
  return [
    rffmScheduleWeekPageHtml(teams,previousFriday,{title:'ÚLTIMOS RESULTADOS',mode:'previous'}),
    rffmScheduleWeekPageHtml(teams,activeFriday,{title:'HORARIOS DE ESTA SEMANA',mode:'current'}),
    rffmScheduleWeekPageHtml(teams,nextFriday,{title:'HORARIOS PRÓXIMA SEMANA',mode:'next'})
  ].join('');
}

let rffmPreparedPdfReport=null;
let rffmPreparedPdfOldTitle='';
let rffmPdfPreparing=false;

function rffmExportButton(){
  return [...document.querySelectorAll('button')].find(b=>/exportar pdf|pdf preparado|preparando pdf/i.test(b.textContent||''))||null;
}
async function preloadRffmPdfImages(root,onProgress){
  const urls=[...new Set([...root.querySelectorAll('img')].map(img=>img.currentSrc||img.src).filter(src=>/^https?:\/\//i.test(src)))];
  let done=0;
  const loadOne=url=>new Promise(resolve=>{
    const img=new Image();let settled=false;
    const finish=()=>{if(settled)return;settled=true;done++;onProgress?.(done,urls.length);resolve()};
    img.onload=async()=>{try{if(typeof img.decode==='function')await img.decode()}catch{}finish()};
    img.onerror=finish;img.src=url;
  });
  await Promise.race([Promise.all(urls.map(loadOne)),new Promise(resolve=>setTimeout(resolve,8000))]);
  return {done,total:urls.length};
}
function resetPreparedRffmPdf(){
  document.documentElement.classList.remove('rffm-pdf-mode');
  rffmPreparedPdfReport?.remove();rffmPreparedPdfReport=null;
  if(rffmPreparedPdfOldTitle){document.title=rffmPreparedPdfOldTitle;rffmPreparedPdfOldTitle=''}
  const btn=rffmExportButton();if(btn){btn.disabled=false;btn.textContent='Exportar PDF'}
}
function printPreparedRffmPdf(){
  if(!rffmPreparedPdfReport)return;
  window.print();
  setTimeout(resetPreparedRffmPdf,500);
}

async function exportRffmPdf(){
  if(rffmPreparedPdfReport&&!rffmPdfPreparing){printPreparedRffmPdf();return;}
  const groups=rffmCategoryGroups(),teams=groups.flatMap(g=>g.teams),oldTitle=document.title,now=new Date();
  const y=now.getFullYear(),m=String(now.getMonth()+1).padStart(2,'0'),d=String(now.getDate()).padStart(2,'0');
  document.title=`Los_Yebenes_Resultados_${y}-${m}-${d}`;
  document.getElementById('rffmPrintReport')?.remove();
  const report=document.createElement('div');report.id='rffmPrintReport';report.className='rffm-print-report';
  for(const g of groups)for(const t of g.teams){const data=rffmResultsByTeam.get(t.id)||{};const page=document.createElement('section');page.className='rffm-pdf-page rffm-pdf-team-page';page.innerHTML=`<div class="rffm-pdf-page-inner"><header class="rffm-pdf-brand"><img src="${esc(visualTheme.logo_url||DEFAULT_VISUAL_THEME.logo_url)}" alt="Escudo C.D. Los Yébenes San Bruno"><div><strong>C.D. Los Yébenes San Bruno</strong><span>Temporada 2026/2027 · Resultados RFFM</span></div></header><header class="rffm-pdf-category">${esc(g.label)}</header>${rffmPdfTeamHtml(t,data)}</div>`;report.appendChild(page)}
  report.insertAdjacentHTML('beforeend',rffmSchedulePagesHtml(teams));document.body.appendChild(report);document.documentElement.classList.add('rffm-pdf-mode');
  try{
    rffmPdfPreparing=true;rffmPreparedPdfReport=report;rffmPreparedPdfOldTitle=oldTitle;
    const btn=rffmExportButton();
    if(btn){btn.disabled=true;btn.textContent='Preparando PDF…'}
    await hydrateRffmScorerPhotos(report);
    report.querySelectorAll('img').forEach(img=>{img.loading='eager'});
    await preloadRffmPdfImages(report,(done,total)=>{if(btn)btn.textContent=`Preparando PDF… ${done}/${total}`});
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    rffmPdfPreparing=false;
    if(btn){btn.disabled=false;btn.textContent='PDF preparado · Exportar'}
  }catch(err){
    rffmPdfPreparing=false;resetPreparedRffmPdf();throw err;
  }
}

function renderStructure(){
  if(!$('#seasonsTable'))return;
  const canManageStructure=can('structure.manage');
  const canEconomic=canManageStructure;
  if(dbStructureLoaded){
    const active=dbActiveSeason(),context=dbContextSeason();
    if($('#structureSeasonName'))$('#structureSeasonName').textContent=context?.name||'—';
    if($('#structureSeasonState'))$('#structureSeasonState').textContent=context?`Estado: ${seasonStatusLabel(context.status)}${context.id!==active?.id?' · Temporada de trabajo distinta de la vigente':''}`:'';
    $('#openSeasonModal').style.display='none';
    $('#openTeamModal').style.display='none';
    $('#seasonsTable').innerHTML=dbSeasons.map(s=>`<tr><td><strong>${esc(s.name)}</strong></td><td>${fmt(s.startDate)}</td><td>${fmt(s.endDate)}</td><td>${s.id===active?.id?'<span class="status complete">Vigente</span>':'—'}</td><td>${esc(seasonStatusLabel(s.status))}</td><td>${s.id===context?.id?'<span class="status complete">En uso</span>':`<button class="secondary tiny use-context-season" data-id="${esc(s.id)}">Trabajar aquí</button>`}</td></tr>`).join('');
    $$('.use-context-season').forEach(b=>b.onclick=()=>{setDbContextSeason(b.dataset.id);renderStructure()});
    const body=$('#structureTeamsTable');
    body.innerHTML='<tr><td colspan="10">Cargando equipos y configuración económica…</td></tr>';
    loadEconomicConfigs().then(()=>{
      body.innerHTML=sortTeamsByCategoryAge(dbSeasonTeams(),true).map(t=>{
        const c=dbEconomicConfigs.find(x=>x.equipo_id===t.id);
        const playersCount=remoteClubPlayers.filter(p=>p.assignment?.equipo_id===t.id&&p.active).length;
        const amount=c?moneyEUR(c.importe_inscripcion):'<span class="meta">Sin configurar</span>';
        const configured=!!c&&(!c.requiere_pago_ficha||Number(c.importe_inscripcion)>0);
        return `<tr class="structure-team-row" data-id="${esc(t.id)}" tabindex="0"><td><strong>${esc(t.name)}</strong>${t.code?`<div class="meta">${esc(t.code)}</div>`:''}</td><td>${esc(dbCategoryName(t.categoryId))}</td><td>${t.modality?esc(t.modality):'—'}</td><td>${playersCount||'—'}</td><td>${coaches.filter(c=>c.active&&(c.assignments||[]).some(a=>a.teamId===t.id&&assignmentState(a)==='active')).length||'—'}</td><td>${amount}</td><td>${c?(c.admite_fraccionamiento?'Sí':'No'):'—'}</td><td>${c?(c.requiere_pago_ficha?'Sí':'No'):'—'}</td><td>${rffmConfigState(rffmIntegrationFor(t.id))}</td><td><span class="status ${t.active&&configured?'complete':t.active?'pending':'returned'}">${!t.active?'Inactivo':configured?'Activo':'Economía pendiente'}</span></td></tr>`;
      }).join('')||'<tr><td colspan="10">No hay equipos configurados para la temporada.</td></tr>';
      $$('.structure-team-row').forEach(r=>{
        if(canEconomic){r.onclick=()=>openTeamEdit(r.dataset.id);r.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openTeamEdit(r.dataset.id)}}}
      });
    }).catch(err=>{body.innerHTML=`<tr><td colspan="10">No se pudo cargar la configuración: ${esc(err.message||err)}</td></tr>`});
    return;
  }
  $('#openSeasonModal').style.display=canManageStructure?'inline-flex':'none';$('#openTeamModal').style.display=canManageStructure?'inline-flex':'none';$('#seasonsTable').innerHTML=seasons.map(s=>`<tr><td><strong>${esc(s.name)}</strong></td><td>${fmt(s.startDate)}</td><td>${fmt(s.endDate)}</td><td>${s.id===currentSeasonId?'<span class="status complete">Actual</span>':'—'}</td><td>${s.active?'Activa':'Cerrada'}</td><td>${canManageStructure&&s.id!==currentSeasonId?`<button class="secondary tiny activate-season" data-id="${s.id}">Usar</button>`:''}</td></tr>`).join('');$$('.activate-season').forEach(b=>b.onclick=()=>{currentSeasonId=b.dataset.id;writeJSON(K.currentSeason,currentSeasonId);recalculateSeasonCategories(currentSeasonId);recordAudit('Cambio de temporada activa','',seasonName(currentSeasonId));$('#currentSeasonLabel').textContent=seasonName(currentSeasonId);renderStructure();renderClub();renderMedical();renderCoaches()});$('#structureTeamsTable').innerHTML=sortTeamsByCategoryAge(currentSeasonTeams(),false).map(t=>`<tr class="structure-team-row" data-id="${esc(t.id)}" ${canManageStructure?'tabindex="0"':''}><td><strong>${esc(t.name)}</strong></td><td>${esc(categoryName(t.categoryId))}</td><td>${t.modality?esc(t.modality):'—'}</td><td>${playerTeams.filter(a=>a.teamId===t.id&&a.seasonId===currentSeasonId&&assignmentState(a)==='active').length}</td><td>${coaches.filter(c=>c.active&&(c.assignments||[]).some(a=>a.teamId===t.id&&assignmentState(a)==='active')).length}</td><td>—</td><td>—</td><td>—</td><td>—</td><td><span class="status ${t.active?'complete':'returned'}">${t.active?'Activo':'Inactivo'}</span></td></tr>`).join('');if(canManageStructure)$$('.structure-team-row').forEach(r=>{r.onclick=()=>openTeamEdit(r.dataset.id);r.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openTeamEdit(r.dataset.id)}}})
}
function saveTeamAssignment(){if(currentRole==='coach')return;const p=players.find(x=>x.id===selectedPlayerId),i=inscriptionFor(selectedPlayerId);if(!p||!i||i.workflow==='review')return;const teamId=$('#adminTeam').value,old=activeTeamAssignment(p.id);if(old?.teamId===teamId)return;if(old){old.endDate=isoToday();old.reason='Cambio de equipo';}if(teamId){playerTeams.push({id:uid('pt'),playerId:p.id,seasonId:currentSeasonId,teamId,startDate:isoToday(),endDate:currentSeason().endDate,reason:old?'Cambio de equipo':'Asignación inicial'})}savePlayerTeams();recordAudit('Asignación de equipo',p.id,teamId?`Asignado a ${teamName(teamId)}`:'Equipo retirado');openAdminPlayer(p.id);renderClub();renderCoaches();renderStructure()}
function advanceSelected(){const i=inscriptionFor(selectedPlayerId);if(currentRole==='coach'||!i)return;const ix=Math.max(0,WORKFLOW.findIndex(x=>x.key===i.workflow)),n=WORKFLOW[Math.min(ix+1,WORKFLOW.length-1)];updateInscription(selectedPlayerId,x=>({...x,workflow:n.key,federation:n.federation,status:['ready','federated'].includes(n.key)?'complete':'pending',familyActionRequired:false,returnMessage:''}),'Avance de estado');openAdminPlayer(selectedPlayerId)}
function setWorkflowSelected(){if(currentRole==='coach')return;const wf=WORKFLOW.find(x=>x.key===$('#adminWorkflow').value);if(!wf)return;updateInscription(selectedPlayerId,x=>({...x,workflow:wf.key,federation:wf.federation,status:['ready','federated'].includes(wf.key)?'complete':'pending',familyActionRequired:false,returnMessage:''}),'Cambio manual de estado');openAdminPlayer(selectedPlayerId)}
function returnSelected(){const v=playerVM(players.find(x=>x.id===selectedPlayerId));if(currentRole==='coach'||v.rep?.type!=='guardian')return;const m=$('#returnMessage').value.trim();if(!m){showAppMessage('Indica qué debe revisar la familia.');return}updateInscription(selectedPlayerId,x=>({...x,workflow:'review',federation:'Devuelto a familia',status:'pending',familyActionRequired:true,returnMessage:m}),'Devuelto a familia: '+m);$('#adminPlayerModal').close()}

function syncGuardianDocumentField(){const f=$('#playerForm'),wrap=$('#guardianDniField'),input=f?.elements?.guardianDni,hint=$('#guardianDniHint');if(!f||!wrap||!input)return;const familyMode=currentRole==='family';wrap.classList.toggle('hidden',!familyMode);input.disabled=!familyMode;input.required=familyMode;if(!familyMode){input.value='';return}const dni=currentUser?.source==='supabase'?normDni(currentUser.documentNumber||''):normDni(personForUser(currentUser?.id)?.dni||'');input.value=dni;input.readOnly=!!dni;if(hint)hint.textContent=dni?'Documento propio del tutor, recuperado automáticamente de su cuenta.':'No hay DNI/NIE de tutor registrado. Completa la identidad antes de inscribir un menor.'}
function openPlayerForNew(){editingPlayerId=null;editingFromCorrection=false;const f=$('#playerForm');f.reset();['name','surname1','surname2','birth','playerEmail','playerEmailConfirm','dni'].forEach(n=>{const el=f.elements[n];if(el)el.readOnly=false});const docTypeEl=f.elements.childDocumentType;if(docTypeEl){docTypeEl.style.pointerEvents='';docTypeEl.tabIndex=0;docTypeEl.setAttribute('aria-disabled','false')}f.elements.email.value=currentUser?.email||'';f.elements.phone.value=currentUser?.phone||'';syncGuardianDocumentField();syncPlayerRequirements();$('#playerModalEyebrow').textContent='Nueva inscripción';$('#playerCorrectionContext')?.classList.add('hidden');$('#playerModalTitle').textContent='Datos del jugador';$('#savePlayer').textContent='Guardar jugador';refreshCalculatedCategory(f);blockPasteOnEmailConfirm(f);$('#playerModal').showModal()}
function openPlayerForEdit(id){const p=familyAccessPlayers().find(x=>x.id===id);if(!p)return;editingPlayerId=id;const f=$('#playerForm'),parts=p.name.split(' '),i=inscriptionFor(id);f.elements.name.value=parts[0]||'';f.elements.surname1.value=parts[1]||'';f.elements.surname2.value=parts.slice(2).join(' ');f.elements.birth.value=p.birth||'';f.elements.dni.value=p.dni||'';f.elements.email.value=currentUser.email||'';f.elements.phone.value=currentUser.phone||'';syncGuardianDocumentField();$('#playerModalTitle').textContent='Revisar datos del jugador';$('#savePlayer').textContent='Guardar cambios';refreshCalculatedCategory(f);$('#playerModal').showModal()}

// FCH-3E/I5: the only remote mutation is an Administrator-only, atomic
// representation replacement. Majority-of-age transitions remain in the
// existing maintenance Edge Function, never in the browser or a client RPC.
let remoteTutorChangePlayerId='',remoteTutorChangeExpectedId=null;
const remoteTutorChangesInFlight=new Set();
function remoteTutorChangeErrorMessage(error){
  const detail=String(error?.message||error||'');
  const messages={
    FCH3E_TUTOR_UNAUTHORIZED:'Solo un administrador autorizado puede cambiar la representación.',
    FCH3E_TUTOR_INVALID_REQUEST:'Indica otro tutor registrado y un motivo de al menos 12 caracteres.',
    FCH3E_TUTOR_PLAYER_UNAVAILABLE:'El jugador o su identidad no están activos.',
    FCH3E_TUTOR_BIRTH_REQUIRED:'Falta la fecha de nacimiento del jugador.',
    FCH3E_TUTOR_ADULT_MANUAL_REVIEW:'La representación de adultos requiere revisión jurídica documental; no se puede sustituir desde este formulario.',
    FCH3E_TUTOR_TARGET_UNAVAILABLE:'El nuevo tutor debe ser una persona adulta, activa, con cuenta propia y rol Tutor vigente.',
    FCH3E_TUTOR_TARGET_DOCUMENT_REQUIRED:'El tutor debe tener un DNI/NIE principal registrado.',
    FCH3E_TUTOR_SAME_PERSON:'El tutor seleccionado ya es el representante actual.',
    FCH3E_TUTOR_STALE:'La representación ha cambiado desde que abriste la ficha. Actualízala antes de continuar.',
    FCH3E_TUTOR_SAME_DAY:'No es seguro sustituir una representación iniciada hoy con el modelo actual de fechas. Contacta con administración para revisar el caso.',
    FCH3E_TUTOR_OVERLAPPING_HISTORY:'Existen representaciones con vigencia superpuesta. Hay que revisar el histórico antes de continuar.'
  };
  return Object.entries(messages).find(([key])=>detail.includes(key))?.[1]||detail;
}
async function openRemoteChangeTutor(){
  const v=fichasDetailFor(selectedRemotePlayerId);
  if(currentRole!=='admin'||currentUser?.source!=='supabase'||!can('players.manage')||!can('people.manage')||!v)return;
  if(activeClubViewId()==='clubView'&&fichasHistoricalSeason())return;
  if(ageOn(v.birth)===null||ageOn(v.birth)>=18){
    await showAppMessage('Para un jugador mayor de edad solo cabe una excepción jurídica documentada. Este cambio no se tramita desde el formulario ordinario.',{tone:'warning'});return;
  }
  remoteTutorChangePlayerId=v.id;remoteTutorChangeExpectedId=v.representation?.id||null;
  const f=$('#changeTutorForm');f.reset();
  const exception=f.elements.legalException?.closest('label');if(exception){exception.hidden=true;exception.classList.add('hidden');}
  f.elements.legalException.checked=false;
  const select=$('#tutorUserSelect');select.disabled=true;
  select.innerHTML='<option value="">Consultando tutores autorizados…</option>';
  $('#changeTutorModal').showModal();
  try{
    await loadSupabasePersons();
    if(remoteTutorChangePlayerId!==v.id||!$('#changeTutorModal').open)return;
    const today=isoToday();
    const tutors=dbPersons.filter(p=>p.activo!==false&&!!p.auth_user_id&&p.id!==v.representation?.representante_persona_id
      &&!!p.fecha_nacimiento&&ageOn(p.fecha_nacimiento)>=18&&remotePersonRoleCodes(p.id).includes('tutor'));
    select.innerHTML='<option value="">Seleccionar tutor con cuenta y perfil vigente</option>'+
      tutors.map(p=>`<option value="${esc(p.id)}">${esc(remotePersonName(p))} · ${esc(p.email_contacto||'Sin correo de contacto')}</option>`).join('');
    select.disabled=!tutors.length;
    if(!tutors.length)await showAppMessage('No hay tutores activos con cuenta propia y rol vigente. Registra o habilita el perfil en Personas antes de modificar la representación.');
  }catch(err){select.innerHTML='<option value="">No se pudieron cargar los tutores</option>';select.disabled=true;
    await showAppMessage('No se pudieron cargar los tutores: '+String(err.message||err));}
}
async function submitRemoteChangeTutor(form){
  const id=remoteTutorChangePlayerId,expected=remoteTutorChangeExpectedId;
  if(currentRole!=='admin'||currentUser?.source!=='supabase'||!can('players.manage')||!id||remoteTutorChangesInFlight.has(id))return;
  if(activeClubViewId()==='clubView'&&fichasHistoricalSeason())return;
  const fd=new FormData(form),target=String(fd.get('tutorUserId')||''),reason=String(fd.get('reason')||'').trim();
  if(!target||reason.length<12||reason.length>500){await showAppMessage('Selecciona otro tutor y escribe un motivo entre 12 y 500 caracteres.');return;}
  const person=dbPersons.find(p=>p.id===target);if(!person)return;
  remoteTutorChangesInFlight.add(id);
  const submit=form.querySelector('button[type="submit"]');if(submit){submit.disabled=true;submit.textContent='Comprobando…';}
  let saved=false;
  try{
    const confirmed=await showAppConfirm({eyebrow:'REPRESENTACIÓN LEGAL',title:'Confirmar sustitución de tutor',tone:'warning',
      message:`Vas a sustituir el tutor de ${fichasDetailFor(id)?.name||'este jugador'} por ${remotePersonName(person)}. Se revocará el acceso ordinario anterior y se conservará su histórico. Confirma que has verificado la legitimación del nuevo tutor y el motivo aportado.`,
      confirmLabel:'Confirmar cambio',cancelLabel:'Cancelar'});
    if(!confirmed)return;
    if(currentRole!=='admin'||remoteTutorChangePlayerId!==id||selectedRemotePlayerId!==id)throw new Error('La ficha o el perfil ha cambiado. Reabre el formulario.');
    if(submit)submit.textContent='Cambiando tutor…';
    const {error}=await sb.rpc('cambiar_tutor_jugador_v1',{
      p_jugador_id:id,p_nuevo_tutor_persona_id:target,p_motivo:reason,p_representacion_actual_id:expected
    });
    if(error)throw error;
    saved=true;$('#changeTutorModal').close();remoteTutorChangePlayerId='';
    await refreshAdminAfterWorkflowWrite(id);
    await showAppMessage('Tutor actualizado. El histórico se conserva y el acceso anterior queda finalizado.',{title:'Representación modificada',tone:'success'});
  }catch(err){console.error('Cambio de tutor',err);
    await showAppMessage(saved?'El tutor se ha cambiado, pero no se pudo actualizar la pantalla. Reabre la ficha.':'No se pudo cambiar el tutor: '+remoteTutorChangeErrorMessage(err),{title:saved?'Actualización pendiente':'Cambio no completado',tone:'warning'});
  }finally{remoteTutorChangesInFlight.delete(id);if(submit?.isConnected){submit.disabled=false;submit.textContent='Cambiar tutor';}}
}
function remoteAdultReadinessHtml(v){
  const age=ageOn(v.birth),birthday=v.birth?addYears(v.birth,18):null;
  if(age===null||!birthday)return '<div class="warning-box">Falta la fecha de nacimiento. No se puede determinar la transición de mayoría de edad.</div>';
  const email=String(v.playerEmail||'').trim(),rep=v.representation,legal=rep?.excepcion_representacion_adulto===true;
  const description=legal?'Existe una excepción jurídica de representación adulta. Debe revisarse con el soporte legal correspondiente.':
    age<18?(email?'El correo propio consta en la Persona. La transición de roles y representación será automática en el mantenimiento programado al cumplir 18 años.':'Falta el correo propio del jugador. La familia debe informarlo antes de que pueda completarse su transición automática.'):
    rep?email?'El jugador ya es mayor de edad y conserva representación ordinaria. La transición automática puede estar pendiente del mantenimiento programado.':'El jugador ya es mayor de edad, pero no tiene correo propio; el procesamiento de mayoría de edad no cerrará su representación hasta que se informe.':
      'No consta representación ordinaria vigente. El acceso personal del jugador se gestiona desde su propia cuenta; este panel no acredita que ya haya iniciado sesión.';
  return `<div class="checklist"><div class="check"><span>Mayoría de edad</span><strong>${esc(fmt(birthday))}</strong></div><div class="check"><span>Edad actual</span><strong>${age} años</strong></div><div class="check"><span>Correo propio</span><strong class="${email?'ok-text':'warn-text'}">${email?'Informado':'Pendiente'}</strong></div><div class="check"><span>Representación</span><strong>${legal?'Excepción jurídica':rep?'Vigente':'Sin tutor vigente'}</strong></div></div><div class="warning-box">${esc(description)}<p>Las contraseñas y las cuentas de autenticación no se crean desde la ficha administrativa. El proceso de mayoría de edad pertenece al mantenimiento interno del servidor.</p></div>`;
}
function openRemoteSelfRepresentation(){
  const v=fichasDetailFor(selectedRemotePlayerId);
  if(currentRole!=='admin'||currentUser?.source!=='supabase'||!can('players.manage')||!v)return;
  if(activeClubViewId()==='clubView'&&fichasHistoricalSeason())return;
  const f=$('#selfRepresentationForm');f.reset();
  $('#selfRepresentationLegacyFields').hidden=true;$('#selfRepresentationLegacyFields').classList.add('hidden');
  $('#selfRepresentationRemoteStatus').innerHTML=remoteAdultReadinessHtml(v);
  $('#selfRepresentationRemoteStatus').hidden=false;$('#selfRepresentationRemoteStatus').classList.remove('hidden');
  $('#selfRepresentationSubmit').hidden=true;$('#selfRepresentationSubmit').classList.add('hidden');
  $('#selfRepresentationHint').textContent='Consulta de preparación y transición. No se ejecutan cambios de roles, representación ni cuentas desde esta pantalla.';
  $('#selfRepresentationModal').showModal();
}
function openChangeTutor(){if(currentUser?.source==='supabase')return openRemoteChangeTutor();if(currentRole!=='admin')return;const exception=$('#changeTutorForm').elements.legalException?.closest('label');if(exception){exception.hidden=false;exception.classList.remove('hidden');}const p=players.find(x=>x.id===selectedPlayerId);if(!p)return;const eligible=users.filter(u=>hasRole(u,'family')&&u.active);$('#tutorUserSelect').innerHTML='<option value="">Seleccionar tutor registrado</option>'+eligible.map(u=>`<option value="${u.id}">${esc(u.name)} · ${esc(u.email)}</option>`).join('');$('#changeTutorForm').reset();$('#changeTutorModal').showModal()}
function openSelfRepresentation(){if(currentUser?.source==='supabase')return openRemoteSelfRepresentation();if(currentRole!=='admin')return;$('#selfRepresentationLegacyFields').hidden=false;$('#selfRepresentationLegacyFields').classList.remove('hidden');$('#selfRepresentationRemoteStatus').hidden=true;$('#selfRepresentationRemoteStatus').classList.add('hidden');$('#selfRepresentationSubmit').hidden=false;$('#selfRepresentationSubmit').classList.remove('hidden');const p=players.find(x=>x.id===selectedPlayerId);if(!p)return;const pu=currentPlayerUser(p),d=daysTo18(p),a=ageOn(p.birth);const f=$('#selfRepresentationForm');f.reset();if(pu)f.elements.email.value=pu.email;$('#selfRepresentationHint').textContent=a>=18?'El jugador ya es mayor de edad: la cuenta se activará ahora y la representación ordinaria del tutor finalizará.':`La cuenta quedará preparada y se activará al cumplir 18 años${d!==null?` (en ${d} días)`:''}.`;$('#selfRepresentationModal').showModal()}

// BIGBANG-01 / PERF-01A: rosters read their own minimal, authorized season snapshot.
// This is not an authorization grant. The existing RPC 111 and RLS are the data boundary.
// Only the authorized season roster is fetched for sporting views. Never hydrate
// the complete Fichas/Club administrative snapshot merely to show a team.
let rosterReadSnapshot=null;
let rosterReadInFlight=null;
function invalidateRosterRead(){rosterReadSnapshot=null;rosterReadInFlight=null;}
async function rosterAuthorizedPlayers(){
  const grant=activeProfileForRole()?.grantId,season=dbActiveSeason();
  if(!sb||currentUser?.source!=='supabase'||!grant||!season||
     !canAny('players.read_all','players.read_assigned'))return [];
  const key=rosterListContextKey();
  if(rosterReadSnapshot?.key===key)return rosterReadSnapshot.rows;
  if(rosterReadInFlight?.key===key)return rosterReadInFlight.promise;
  const promise=(async()=>{
    const coachScope=currentRole==='coach';
    // FCH-3E I2: the coach receives ONLY the minimal scoped roster with two
    // derived booleans. Never call the administrative 111 projection as coach.
    const {data,error}=await sb.rpc(coachScope?'plantilla_alineabilidad_v1':'participacion_autorizada_v1',{
      p_temporada_id:season.id,p_persona_rol_id:grant
    });
    if(error)throw error;
    if(!Array.isArray(data))throw new Error('Respuesta de plantillas no válida');
    if(data.length>=1000)throw new Error('Plantilla en límite de página: verificar paginación antes de mostrar resultados incompletos');
    if(coachScope&&data.some(p=>typeof p.ficha_tramitada!=='boolean'||typeof p.reconocimiento_vigente!=='boolean'))
      throw new Error('Faltan estados de alineabilidad confirmados por el servidor');
    const rows=data.map(p=>({
      id:p.jugador_id,personId:coachScope?null:p.persona_id,
      name:[p.nombre,p.primer_apellido,p.segundo_apellido].filter(Boolean).join(' '),
      active:p.jugador_activo!==false,categoryName:p.categoria_nombre||dbCategoryName(p.categoria_id),
      inscription:coachScope?null:{id:p.inscripcion_id,estado:p.inscripcion_estado,categoria_id:p.categoria_id},
      assignment:p.equipo_id?{id:p.asignacion_id,equipo_id:p.equipo_id}:null,
      teamName:p.equipo_nombre||'Sin equipo',
      ...(coachScope?{fichaTramitada:p.ficha_tramitada===true,
        reconocimientoVigente:p.reconocimiento_vigente===true,
        photoPath:typeof p.foto_path==='string'?p.foto_path:null}:{})
    }));
    // Never publish rows retrieved under a former user, grant, role or season.
    if(key!==rosterListContextKey()||!canAny('players.read_all','players.read_assigned'))return [];
    rosterReadSnapshot={key,rows};
    return rows;
  })();
  rosterReadInFlight={key,promise};
  try{return await promise;}finally{if(rosterReadInFlight?.promise===promise)rosterReadInFlight=null;}
}

function rosterStatus(v){return currentRole==='coach'?'Jugador de la plantilla':v.inscription?.estado?remotePlayerStateLabel(v):'Pendiente';}
function rosterInitials(name){return String(name||'?').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'?';}
// Sports-style list component shared by Team > Plantilla and Coach > Mis plantillas.
// Position, shirt number and portrait are not inferred from the player's name or category.
// Avatar deportivo compartido: el PNG local es el respaldo, nunca una foto ficticia.
// La foto se utiliza solo si llega en el propio registro autorizado de plantilla;
// participacion_autorizada_v1 (migracion 111) aun no publica fotos ni dorsales.
function rosterTrustedPortrait(v){
  const url=v?.photoUrl||v?.foto_url||null;
  if(typeof url!=='string')return null;
  const value=url.trim();
  if(value.startsWith('assets/'))return value;
  try{const parsed=new URL(value,location.href);return parsed.protocol==='https:'?parsed.href:null}catch{return null}
}
// COACH-PLAYER-01: immutable notes and effective-dated positions, backed by migration 117.
// This catalog must remain in sync with the RPC allowlist (contract tests check that).
const COACH_PLAYER_POSITIONS=[
  ['portero','Portero','Portería'],
  ['central_d','Defensa central derecho','Defensa'],['central_i','Defensa central izquierdo','Defensa'],
  ['lateral_d','Lateral derecho','Defensa'],['lateral_i','Lateral izquierdo','Defensa'],
  ['carrilero_d','Carrilero derecho','Defensa'],['carrilero_i','Carrilero izquierdo','Defensa'],
  ['libero','Líbero','Defensa'],
  ['pivote','Mediocentro defensivo / pivote','Mediocampo'],
  ['medio_centro','Mediocentro / interior','Mediocampo'],
  ['volante_d','Volante derecho','Mediocampo'],['volante_i','Volante izquierdo','Mediocampo'],
  ['mediapunta','Mediapunta','Mediocampo'],
  ['extremo_d','Extremo derecho','Delantera'],['extremo_i','Extremo izquierdo','Delantera'],
  ['segundo_delantero','Segundo delantero','Delantera'],
  ['delantero_centro','Delantero centro','Delantera'],['falso_nueve','Falso 9','Delantera']
];
const COACH_PLAYER_GROUPS=['Portería','Defensa','Mediocampo','Delantera','Sin posición asignada'];
// Visual coordinates are presentation-only; RPC codes and position catalog remain unchanged.
const COACH_PLAYER_PITCH_LAYOUT={
  portero:['POR',50,93],central_d:['DCD',62,77],central_i:['DCI',38,77],
  lateral_d:['LD',84,79],lateral_i:['LI',16,79],carrilero_d:['CAD',94,65],carrilero_i:['CAI',6,65],
  libero:['LIB',50,82],pivote:['PIV',50,64],medio_centro:['MC',50,49],
  volante_d:['VD',80,48],volante_i:['VI',20,48],mediapunta:['MP',50,34],
  extremo_d:['ED',86,22],extremo_i:['EI',14,22],segundo_delantero:['SD',64,19],
  delantero_centro:['DC',50,9],falso_nueve:['F9',36,19]
};
function coachPlayerPitchMarkup(selected){
  return `<div class="coach-player-pitch" role="group" aria-label="Campo de fútbol: selecciona las demarcaciones aptas">
    <div class="coach-player-pitch-markings" aria-hidden="true"><div class="coach-player-pitch-center"></div><div class="coach-player-pitch-box coach-player-pitch-box--top"></div><div class="coach-player-pitch-box coach-player-pitch-box--bottom"></div></div>
    ${COACH_PLAYER_POSITIONS.map(([code,label])=>{
      const [short,x,y]=COACH_PLAYER_PITCH_LAYOUT[code];
      return `<label class="coach-player-pitch-choice" style="--pitch-x:${x}%;--pitch-y:${y}%" title="${esc(label)}" aria-label="${esc(label)}"><input type="checkbox" name="position" value="${esc(code)}" aria-label="${esc(label)}" ${selected.has(code)?'checked':''}/><span aria-hidden="true">${esc(short)}</span><span class="coach-player-pitch-tooltip" aria-hidden="true">${esc(label)}</span></label>`;
    }).join('')}
  </div>`;
}
function coachPlayerPosition(code){return COACH_PLAYER_POSITIONS.find(p=>p[0]===code)||null}
function coachPlayerPositionLabel(code){return coachPlayerPosition(code)?.[1]||'Sin posición asignada'}
function coachPlayerPositionGroup(code){return coachPlayerPosition(code)?.[2]||'Sin posición asignada'}
function coachPlayerCanEdit(teamId){
  return currentUser?.source==='supabase'&&currentRole==='coach'&&
    can('teams.roster.read_assigned')&&can('players.read_assigned')&&
    activeProfileCoachAssignments().some(a=>a.teamId===teamId);
}
async function coachPlayerLoadPositions(teamId,rows,key,generation){
  const season=dbActiveSeason();
  if(!sb||!season||key!==clubLoadContextKey())throw new Error('Contexto de plantilla no disponible');
  const {data,error}=await sb.rpc('seguimiento_plantilla_v1',{
    p_temporada_id:season.id,p_equipo_id:teamId
  });
  if(error?.code==='PGRST202'){
    // Migration 117 may not yet be applied while DEVELOP frontend is already live.
    // Keep the existing authorized roster visible, but do not expose tracking actions.
    if(key!==clubLoadContextKey()||generation!==identityContextGeneration)return null;
    return rows.map(v=>({...v,trackingUnavailable:true}));
  }
  if(error)throw error;
  if(!Array.isArray(data))throw new Error('Respuesta de posiciones no válida');
  if(key!==clubLoadContextKey()||generation!==identityContextGeneration)return null;
  const byId=new Map(data.map(x=>[x.jugador_id,x]));
  if(rows.some(r=>!byId.has(r.id)))throw new Error('Plantilla incompleta en seguimiento deportivo');
  return rows.map(v=>({...v,predominantCode:byId.get(v.id).predominante||null,
    availablePositions:byId.get(v.id).opciones||[]}));
}
function coachPlayerTrackingMarkup(row,details,editable){
  const history=Array.isArray(details?.posiciones)?details.posiciones:[];
  const notes=Array.isArray(details?.notas)?details.notas:[];
  const current=history.find(x=>!x.hasta)||null;
  const selected=new Set(current?.opciones||[]);
  return `<section class="coach-player-tracking"><div class="meta">Temporada ${esc(dbActiveSeason()?.name||'actual')} · Historial por intervalos</div>
    <div class="coach-player-tabs" role="tablist" aria-label="Seguimiento deportivo"><button type="button" class="coach-player-tab is-active" role="tab" id="coachPlayerTabPositions" aria-controls="coachPlayerPanelPositions" aria-selected="true" data-coach-player-tab="positions">Posiciones</button><button type="button" class="coach-player-tab" role="tab" id="coachPlayerTabNotes" aria-controls="coachPlayerPanelNotes" aria-selected="false" data-coach-player-tab="notes">Notas del entrenador</button></div>
    <div id="coachPlayerPanelPositions" role="tabpanel" aria-labelledby="coachPlayerTabPositions" data-coach-player-panel="positions"><h3>Posiciones</h3>${editable?`<form id="coachPlayerPositionsForm"><p class="meta">Marca todas las posiciones posibles y elige una predominante.</p>
      ${coachPlayerPitchMarkup(selected)}
      <label class="coach-player-primary-label" for="coachPlayerPrimary">Posición predominante</label><select name="primary" id="coachPlayerPrimary" aria-label="Posición predominante"></select>
      <div class="modal-actions"><button type="submit" class="primary">Guardar posiciones</button></div>
      <div id="coachPlayerPositionsStatus" class="meta" role="status"></div></form>`:
      `<p><strong>Predominante actual:</strong> ${esc(coachPlayerPositionLabel(current?.predominante))}</p>`}
    <h4>Historial de posiciones</h4><div class="coach-player-history">${history.map(x=>
      `<div class="coach-player-history-row"><strong>${esc(coachPlayerPositionLabel(x.predominante))}</strong>
      <small>${esc(new Date(x.desde).toLocaleDateString('es-ES'))} - ${x.hasta?esc(new Date(x.hasta).toLocaleDateString('es-ES')):'Actual'} · ${esc(x.entrenador||'Entrenador')}</small>
      <span class="meta">Otras posiciones: ${esc((x.opciones||[]).filter(code=>code!==x.predominante).map(coachPlayerPositionLabel).join(', ')||'Ninguna')}</span></div>`).join('')||'<p class="meta">Todavía no hay posiciones registradas.</p>'}</div></div>
    <div id="coachPlayerPanelNotes" role="tabpanel" aria-labelledby="coachPlayerTabNotes" data-coach-player-panel="notes" hidden><h3>Notas del cuerpo técnico</h3>${editable?`<form id="coachPlayerNoteForm"><label for="coachPlayerNote">Nueva nota</label>
      <textarea id="coachPlayerNote" name="note" maxlength="1200" rows="5" required placeholder="Observación sobre el jugador"></textarea>
      <div class="modal-actions"><button class="primary" type="submit">Añadir nota</button></div>
      <div id="coachPlayerNoteStatus" class="meta" role="status"></div></form>`:''}
    <div class="coach-player-history">${notes.map(n=>`<div class="coach-player-history-row"><strong>${esc(n.entrenador||'Entrenador')}</strong>
      <small>${esc(new Date(n.fecha).toLocaleString('es-ES'))}</small><p>${esc(n.comentario)}</p></div>`).join('')||'<p class="meta">No hay notas registradas para este equipo y temporada.</p>'}</div>
    <p class="meta">Notas internas; no visibles para jugadores ni familias. Autor y fecha registrados por el servidor.</p></div>
  </section>`;
}
function coachPlayerSetTab(dialog,tab){
  const selected=tab==='notes'?'notes':'positions';
  dialog.querySelectorAll('[data-coach-player-tab]').forEach(button=>{
    const active=button.dataset.coachPlayerTab===selected;
    button.classList.toggle('is-active',active);
    button.setAttribute('aria-selected',String(active));
    button.tabIndex=active?0:-1;
  });
  dialog.querySelectorAll('[data-coach-player-panel]').forEach(panel=>{
    panel.hidden=panel.dataset.coachPlayerPanel!==selected;
  });
  dialog.dataset.coachPlayerTab=selected;
}
function coachPlayerSyncPrimary(dialog,preferred){
  const select=dialog.querySelector('#coachPlayerPrimary');if(!select)return;
  const values=[...dialog.querySelectorAll('input[name="position"]:checked')].map(x=>x.value);
  const wanted=values.includes(preferred)?preferred:values[0];
  select.innerHTML=values.map(code=>`<option value="${esc(code)}" ${code===wanted?'selected':''}>${esc(coachPlayerPositionLabel(code))}</option>`).join('');
  select.disabled=!values.length;
  const button=dialog.querySelector('#coachPlayerPositionsForm button[type="submit"]');if(button)button.disabled=!values.length;
}
async function openCoachPlayerTracking(row,teamId,contextKey){
  const dialog=$('#coachPlayerFollowupModal'),content=$('#coachPlayerFollowupBody');
  const season=dbActiveSeason(),generation=identityContextGeneration;
  if(!dialog||!content||!sb||!season||contextKey!==clubLoadContextKey())return;
  const clubViewer=can('structure.manage')&&can('players.read_all');
  const editable=coachPlayerCanEdit(teamId);
  if(!editable&&!clubViewer)return;
  if(row.assignment?.equipo_id!==teamId)return;
  dialog.dataset.coachPlayerTab='positions';
  content.innerHTML='<p class="meta">Cargando seguimiento autorizado…</p>';
  $('#coachPlayerFollowupTitle').textContent=row.name;
  ModalUI.enhance(dialog,{size:'wide'});
  $('#coachPlayerClose').onclick=()=>ModalUI.close(dialog);
  ModalUI.close(dialog);ModalUI.open(dialog);
  const stillCurrent=()=>dialog.open&&contextKey===clubLoadContextKey()&&generation===identityContextGeneration&&dbActiveSeason()?.id===season.id;
  const reload=async()=>{
    const {data,error}=await sb.rpc('seguimiento_jugador_v1',{
      p_jugador_id:row.id,p_temporada_id:season.id,p_equipo_id:teamId
    });
    if(error)throw error;
    if(!stillCurrent())return;
    content.innerHTML=coachPlayerTrackingMarkup(row,data,editable);
    coachPlayerSetTab(dialog,dialog.dataset.coachPlayerTab);
    dialog.querySelectorAll('[data-coach-player-tab]').forEach(button=>button.onclick=()=>coachPlayerSetTab(dialog,button.dataset.coachPlayerTab));
    if(!editable)return;
    coachPlayerSyncPrimary(dialog,(data.posiciones||[]).find(x=>!x.hasta)?.predominante);
    dialog.querySelectorAll('input[name="position"]').forEach(x=>x.onchange=()=>coachPlayerSyncPrimary(dialog,dialog.querySelector('#coachPlayerPrimary')?.value));
    const positionsForm=dialog.querySelector('#coachPlayerPositionsForm');
    positionsForm.onsubmit=async ev=>{
      ev.preventDefault();if(!stillCurrent()||!coachPlayerCanEdit(teamId))return;
      const options=[...positionsForm.querySelectorAll('input[name="position"]:checked')].map(x=>x.value);
      const primary=positionsForm.elements.primary.value;
      if(!options.length||!options.includes(primary))return;
      const button=positionsForm.querySelector('button[type="submit"]');button.disabled=true;
      try{
        const {error:writeError}=await sb.rpc('guardar_posiciones_seguimiento_v1',{
          p_jugador_id:row.id,p_temporada_id:season.id,p_equipo_id:teamId,
          p_opciones:options,p_predominante:primary
        });
        if(writeError)throw writeError;
        if(stillCurrent()){
          await reload();
          if(activeClubViewId()==='rostersView')await renderAssignedRosters();
          if(stillCurrent())await showAppConfirm({mode:'info',tone:'success',eyebrow:'SEGUIMIENTO DEPORTIVO',title:'Posiciones guardadas',message:'Las posiciones del jugador se han guardado correctamente.',confirmLabel:'Aceptar'});
        }
      }catch(err){const status=dialog.querySelector('#coachPlayerPositionsStatus');if(status)status.textContent='No se ha podido guardar: '+String(err.message||err)}
      finally{if(button.isConnected)button.disabled=false}
    };
    const noteForm=dialog.querySelector('#coachPlayerNoteForm');
    noteForm.onsubmit=async ev=>{
      ev.preventDefault();if(!stillCurrent()||!coachPlayerCanEdit(teamId))return;
      const note=noteForm.elements.note.value.trim();if(!note||note.length>1200)return;
      const button=noteForm.querySelector('button[type="submit"]');button.disabled=true;
      try{
        const {error:writeError}=await sb.rpc('anadir_nota_seguimiento_v1',{
          p_jugador_id:row.id,p_temporada_id:season.id,p_equipo_id:teamId,p_comentario:note
        });
        if(writeError)throw writeError;
        if(stillCurrent()){
          await reload();
          if(stillCurrent())await showAppConfirm({mode:'info',tone:'success',eyebrow:'SEGUIMIENTO DEPORTIVO',title:'Nota añadida',message:'La nota del entrenador se ha guardado correctamente.',confirmLabel:'Aceptar'});
        }
      }catch(err){const status=dialog.querySelector('#coachPlayerNoteStatus');if(status)status.textContent='No se ha podido añadir: '+String(err.message||err)}
      finally{if(button.isConnected)button.disabled=false}
    };
  };
  try{await reload()}catch(err){if(stillCurrent())content.innerHTML=`<div class="app-status-panel app-status-panel--error">No se ha podido consultar el seguimiento: ${esc(String(err.message||err))}</div>`}
}
function coachPlayerBindButtons(container,rows,teamId,key){
  const byId=new Map(rows.map(r=>[r.id,r]));
  container.querySelectorAll('.roster-track-player').forEach(button=>button.onclick=()=>{
    const row=byId.get(button.dataset.playerId);
    if(row&&key===clubLoadContextKey())openCoachPlayerTracking(row,teamId,key);
  });
}
// These are two independent confirmations; never infer a medical result from
// the federation state, and never call a failed/missing RPC result "apto".
function coachAlignmentState(v){
  const ficha=v?.fichaTramitada===true,rrmm=v?.reconocimientoVigente===true;
  // The backend excludes inactive players from coach rosters. Guard against
  // stale/injected rows as well: being active does not replace either check.
  const active=v?.active!==false;
  return {ficha,rrmm,alineable:active&&ficha&&rrmm};
}
function coachAlignmentHtml(v){
  const state=coachAlignmentState(v);
  const item=(icon,text,ok,description)=>`<span class="roster-eligibility-signal ${ok?'is-ready':'is-blocked'}" title="${esc(description)}"><span aria-hidden="true">${icon}</span><span>${esc(text)}</span></span>`;
  return `<div class="roster-eligibility" role="group" aria-label="Alineabilidad de ${esc(v.name)}">${item('▤',state.ficha?'Ficha tramitada':'Ficha sin tramitar',state.ficha,state.ficha?'Ficha federativa tramitada':'La ficha federativa no consta como tramitada')}${item('♥',state.rrmm?'RRMM apto y vigente':'RRMM no apto o no vigente',state.rrmm,state.rrmm?'Reconocimiento apto y vigente':'No consta reconocimiento apto y vigente')}<span class="roster-eligibility-result ${state.alineable?'is-ready':'is-blocked'}" role="status">${v?.active===false?'✕ Inactivo':state.alineable?'✓ Alineable':'✕ No alineable'}</span></div>`;
}
async function coachRosterWithPortraits(rows,key,generation){
  const safe=(rows||[]).filter(v=>v?.photoPath&&typeof v.photoPath==='string');
  if(!safe.length)return rows;
  const signed=await Promise.all(safe.map(async v=>{
    try{
      const {data,error}=await sb.storage.from('documentacion-federativa').createSignedUrl(v.photoPath,900);
      if(error||!data?.signedUrl)return [v.id,null];
      return [v.id,data.signedUrl];
    }catch{return [v.id,null]}
  }));
  if(key!==clubLoadContextKey()||generation!==identityContextGeneration)return null;
  const photos=new Map(signed);
  return rows.map(v=>photos.get(v.id)?{...v,photoUrl:photos.get(v.id)}:v);
}
function rosterCardHtml(v,{coach=false}={}){
  const initials=rosterInitials(v.name),portrait=rosterTrustedPortrait(v);
  const dorsal=v.dorsal??v.numero_camiseta??null;
  const dorsalLabel=Number.isInteger(Number(dorsal))&&Number(dorsal)>0&&Number(dorsal)<=99?`#${Number(dorsal)}`:'Dorsal —';
  return `<article class="roster-player-card"><div class="roster-player-identity"><span class="roster-player-avatar" aria-label="${esc(`Imagen de ${v.name}`)}"><img src="${esc(portrait||'assets/jugador-yebenes.png?v=96.6.78')}" alt="" loading="lazy" onerror="this.onerror=null;this.src='assets/jugador-yebenes.png?v=96.6.78'" /></span><span class="roster-player-identity-meta"><b>${esc(initials)}</b><small>${esc(dorsalLabel)}</small></span></div><div class="roster-player-copy"><strong>${esc(v.name)}</strong><small>${esc(v.categoryName||'')} · ${esc(rosterStatus(v))}</small>${coach?coachAlignmentHtml(v):''}${v.trackingUnavailable?'':`<small>${esc(coachPlayerPositionLabel(v.predominantCode))}</small>`}</div>${!v.trackingUnavailable&&(coach?coachPlayerCanEdit(v.assignment?.equipo_id):can('structure.manage'))?`<button type="button" class="secondary tiny roster-track-player" data-player-id="${esc(v.id)}">Seguimiento</button>`:''}${!coach&&can('players.manage')?`<button type="button" class="secondary tiny roster-open-player" data-player-id="${esc(v.id)}">Ver ficha</button>`:''}</article>`;
}
// V96.6.60: one sporting presentation for authorized Coach and Club rosters.
// Scores, fixtures and scorer statistics come exclusively from the existing RFFM snapshots.
function rosterSportMatches(data){
  const source=Array.isArray(data?.calendarMatches)&&data.calendarMatches.length?data.calendarMatches:[data?.lastMatch,data?.nextMatch].filter(Boolean);
  const seen=new Set();
  return source.filter(m=>{
    if(!m||(!m.home&&!m.away))return false;
    const key=[m.matchId||'',m.date||'',m.home||'',m.away||''].join('|');
    if(seen.has(key))return false;seen.add(key);return true;
  }).sort((a,b)=>(rffmPdfMatchDate(a)?.getTime()||0)-(rffmPdfMatchDate(b)?.getTime()||0));
}
function rosterSportIsRest(m){
  const fields=[m?.home,m?.away,m?.opponent,m?.status,m?.estado,m?.matchStatus,m?.situacion];
  return fields.some(v=>/\bdescansa(?:n|r)?\b|\bdescanso\b/i.test(String(v||'')));
}
function rosterSportHasOpponent(m,team){
  if(rosterSportIsRest(m))return false;
  const home=String(m?.home||'').trim(),away=String(m?.away||'').trim();
  // The RFFM record must identify two actual participants, not placeholders.
  const valid=v=>v&&!/^(?:por confirmar|pendiente|sin rival|descansa|descanso|\-+|—)$/i.test(v);
  return Boolean(valid(home)&&valid(away));
}
function rosterSportFixtureState(m,now=new Date()){
  const score=Array.isArray(m?.score)&&m.score.length===2&&m.score.every(x=>x!==null&&x!==''&&Number.isFinite(Number(x)));
  if(score)return {kind:'result',label:`${m.score[0]} - ${m.score[1]}`};
  if(rosterSportIsRest(m)||!rosterSportHasOpponent(m))return {kind:'rest',label:'Descansa'};
  const status=String(m?.status||m?.estado||m?.matchStatus||m?.situacion||'');
  if(/aplazad/i.test(status))return {kind:'postponed',label:'Aplazado'};
  if(/suspendid/i.test(status))return {kind:'suspended',label:'Suspendido'};
  const dt=rffmPdfMatchDate(m);
  // Without a confirmed kick-off time, a fixture is overdue only after its date.
  const dateOnly=String(m?.date||'').match(/(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
  const hasTime=/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/.test(String(m?.time||''));
  const cutoff=dateOnly&&!hasTime?new Date(+dateOnly[3],+dateOnly[2]-1,+dateOnly[1]+1):dt;
  if(cutoff&&cutoff<now)return {kind:'pending-result',label:'Pdte. Resultado'};
  return {kind:'upcoming',label:String(m?.time||'').match(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/)?.[0]||'Por confirmar'};
}
function rosterSportTimeline(data){
  const now=new Date(),matches=rosterSportMatches(data);
  const played=matches.filter(m=>rosterSportFixtureState(m,now).kind==='result');
  const future=matches.filter(m=>rosterSportFixtureState(m,now).kind==='upcoming');
  return {played,future};
}
function rosterSportFixtureHtml(m){
  const state=rosterSportFixtureState(m);
  const rest=state.kind==='rest';
  const home=rest?'':m.home||'',away=rest?'':m.away||'';
  return `<div class="roster-sport-fixture${rest?' roster-sport-fixture--rest':''}"><span class="roster-fixture-day">${esc(m.date||'Fecha pendiente')}<small>${esc(m.jornada?'Jornada '+m.jornada:'')}</small></span><span class="roster-fixture-team roster-fixture-home"><strong>${esc(home)}</strong>${home?rffmLogoHtml(m.homeLogo,home):''}</span><strong class="roster-fixture-score" data-fixture-state="${state.kind}">${esc(state.label)}</strong><span class="roster-fixture-team roster-fixture-away">${away?rffmLogoHtml(m.awayLogo,away):''}<strong>${esc(away)}</strong></span></div>`;
}
function rosterSportMatchSection(title,items,empty){
  return `<section class="roster-sport-group"><h3>${esc(title)}</h3>${items.length?`<div class="roster-fixture-list">${items.map(rosterSportFixtureHtml).join('')}</div>`:`<p class="meta roster-sport-empty">${esc(empty)}</p>`}</section>`;
}
function rosterSportFormHtml(data,team){
  const names=[team?.name,data?.teamName,data?.classification?.teamName].filter(Boolean).map(normalizeRffmText);
  // Match outcomes are omitted if the team cannot be unambiguously identified in the RFFM snapshot.
  const form=rosterSportTimeline(data).played.slice(-10).map(m=>{
    const home=normalizeRffmText(m.home||''),away=normalizeRffmText(m.away||'');
    const isHome=names.some(n=>n&&home===n),isAway=names.some(n=>n&&away===n);
    if(isHome===isAway)return null;
    const a=Number(m.score[isHome?0:1]),b=Number(m.score[isHome?1:0]);
    if(!Number.isFinite(a)||!Number.isFinite(b))return null;
    const rival=isHome?m.away:m.home,logo=isHome?m.awayLogo:m.homeLogo;
    return {result:a>b?'V':a<b?'D':'E',rival,logo};
  }).filter(Boolean);
  if(!form.length)return '';
  const win=form.filter(x=>x.result==='V').length,draw=form.filter(x=>x.result==='E').length,loss=form.length-win-draw;
  return `<section class="roster-sport-group"><h3>Racha de los últimos ${form.length} partidos</h3><div class="roster-form-overview"><div class="roster-form-sequence">${form.map(x=>`<div class="roster-form-match"><span class="roster-form-dot roster-form-dot--${x.result}" title="${esc(x.result==='V'?'Victoria':x.result==='E'?'Empate':'Derrota')}">${x.result}</span>${x.logo?rffmLogoHtml(x.logo,x.rival):`<small>${esc(x.rival||'')}</small>`}</div>`).join('')}</div><div class="roster-form-totals"><span><b>${win}</b> Victorias</span><span><b>${draw}</b> Empates</span><span><b>${loss}</b> Derrotas</span></div></div></section>`;
}
function rosterSportRffmHtml(tab,team,data){
  if(!data)return '<div class="rffm-empty">Todavía no existen resultados federativos guardados para este equipo.</div>';
  if(data.error)return `<div class="rffm-empty">${esc(data.error)}</div>`;
  const {played,future}=rosterSportTimeline(data);
  const recent=rosterSportMatches(data).filter(m=>['result','pending-result'].includes(rosterSportFixtureState(m).kind)).slice(-3).reverse();
  if(tab==='calendario'){
    return `<section class="roster-sport-group"><h3>Calendario ${esc(data.competitionName||'RFFM')}</h3><p class="meta">Partidos disponibles en la última consulta federativa; no se muestran jornadas no recibidas.</p><div class="roster-fixture-list">${rosterSportMatches(data).map(rosterSportFixtureHtml).join('')||'<p class="meta">Sin partidos en el calendario disponible.</p>'}</div></section>`;
  }
  if(tab==='resultados'){
    return `${rosterSportMatchSection('Últimos resultados',rosterSportMatches(data).filter(m=>['result','pending-result'].includes(rosterSportFixtureState(m).kind)).reverse(),'No hay resultados publicados.')}${rosterSportFormHtml(data,team)}<section class="roster-sport-group"><h3>Clasificación</h3>${rffmClassificationHtml(data.classification)}</section>${data.scorers?.length?`<section class="roster-sport-group"><h3>Goleadores del equipo</h3>${rffmScorersHtml(team.id,data.scorers)}</section>`:''}`;
  }
  return `${rosterSportMatchSection('Próximos partidos',future.slice(0,3),'Sin próximos partidos publicados.')}${rosterSportMatchSection('Últimos resultados',recent,'No hay resultados publicados.')}${rosterSportFormHtml(data,team)}${data.classification?.position?`<section class="roster-sport-group"><h3>Posición en la competición</h3>${rffmClassificationHtml(data.classification)}</section>`:''}`;
}
function rosterSportPlayersHtml(rows,{club=false,groupByPosition=false}={}){
  const sorted=[...rows].sort((a,b)=>String(a.name).localeCompare(String(b.name),'es'));
  const groups=groupByPosition?COACH_PLAYER_GROUPS.map(group=>({group,players:sorted.filter(p=>coachPlayerPositionGroup(p.predominantCode)===group)})).filter(g=>g.players.length):[{group:'Plantilla',players:sorted}];
  return `<section class="roster-sport-group"><div class="roster-sport-group-heading"><h3>Plantilla</h3><span class="roster-count">${sorted.length} jugadores</span></div>${groups.map(g=>`<div class="coach-player-position-group"><h4>${esc(g.group)} <span class="roster-count">${g.players.length}</span></h4><div class="roster-player-grid roster-player-grid--sport">${g.players.map(v=>rosterCardHtml(v,{coach:!club})).join('')}</div></div>`).join('')||'<p class="meta">No hay jugadores asignados.</p>'}</section>`;
}
let clubTeamRosterTab='plantilla';
async function renderTeamRoster(teamId){
  const out=$('#teamRosterContent');if(!out||!can('structure.manage')||teamId!==editingTeamId)return;
  const key=clubLoadContextKey(),generation=identityContextGeneration;out.innerHTML='<div class="meta">Cargando plantilla autorizada…</div>';
  try{
    const all=await rosterAuthorizedPlayers();if(teamId!==editingTeamId||key!==clubLoadContextKey())return;
    const team=dbTeams.find(t=>t.id===teamId);if(!team)return;const assigned=all.filter(v=>v.active&&v.assignment?.equipo_id===teamId);
    const eligible=all.filter(v=>v.active&&!v.assignment&&v.inscription?.categoria_id===team?.categoryId&&!['pendiente_revision_inicial','devuelta_familia','cancelada'].includes(v.inscription?.estado));
    const writable=can('players.manage')&&can('structure.manage')&&dbContextSeason()?.id===dbActiveSeason()?.id;
    const tabs=[['ficha','Ficha'],['plantilla','Plantilla'],['resultados','Resultados'],['calendario','Calendario']].filter(x=>can('rffm.results.read_all')||x[0]==='plantilla');
    if(!tabs.some(x=>x[0]===clubTeamRosterTab))clubTeamRosterTab='plantilla';
    const assignmentHtml=writable?`<div class="roster-assign-card"><h3>Añadir jugador sin equipo</h3><div class="meta">Solo jugadores activos de la misma categoría con inscripción admitida. La asignación utiliza la operación atómica autorizada.</div><div class="roster-assign-controls"><select id="rosterUnassignedSelect" aria-label="Jugador sin equipo"><option value="">Seleccionar jugador…</option>${eligible.map(v=>`<option value="${esc(v.id)}">${esc(v.name)}</option>`).join('')}</select><button type="button" class="primary" id="rosterAssignPlayer" ${eligible.length?'':'disabled'}>Añadir a plantilla</button></div><div class="app-status-panel" id="rosterAssignmentStatus" role="status" hidden></div></div>`:'';
    out.innerHTML=`<header class="roster-structure-heading"><strong>${esc(team.name)}</strong><span> · ${assigned.length} jugadores · ${esc(dbCategoryName(team.categoryId))}</span></header><nav class="roster-sport-tabs roster-sport-tabs--embedded" role="tablist" aria-label="Información deportiva del equipo">${tabs.map(([tab,label])=>`<button type="button" class="roster-sport-tab ${clubTeamRosterTab===tab?'active':''}" role="tab" aria-selected="${clubTeamRosterTab===tab}" data-club-roster-tab="${tab}">${label}</button>`).join('')}</nav><div class="roster-sport-panel" id="clubTeamRosterPane" role="tabpanel"></div><div id="clubRosterAssignPane" ${clubTeamRosterTab==='plantilla'?'':'hidden'}>${assignmentHtml}</div>`;
    const pane=out.querySelector('#clubTeamRosterPane');
    const showTab=async tab=>{
      if(teamId!==editingTeamId||key!==clubLoadContextKey()||!pane.isConnected)return;
      clubTeamRosterTab=tab;
      out.querySelectorAll('[data-club-roster-tab]').forEach(b=>{const on=b.dataset.clubRosterTab===tab;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on))});
      out.querySelector('#clubRosterAssignPane').hidden=tab!=='plantilla';
      if(tab==='plantilla'){
        pane.innerHTML='<div class="meta">Cargando posiciones de la plantilla…</div>';
        try{
          const enriched=await coachPlayerLoadPositions(teamId,assigned,key,generation);
          if(!enriched||teamId!==editingTeamId||!pane.isConnected||clubTeamRosterTab!==tab)return;
          pane.innerHTML=(enriched.some(r=>r.trackingUnavailable)?'<p class="meta">Seguimiento deportivo pendiente de activar en la base de datos.</p>':'')+rosterSportPlayersHtml(enriched,{club:true,groupByPosition:!enriched.some(r=>r.trackingUnavailable)});
          pane.querySelectorAll('.roster-open-player').forEach(b=>b.onclick=()=>openRosterPlayer(b.dataset.playerId,teamId));
          coachPlayerBindButtons(pane,enriched,teamId,key);
        }catch(err){if(pane.isConnected)pane.innerHTML=`<div class="app-status-panel app-status-panel--error">No se han podido consultar las posiciones: ${esc(String(err.message||err))}</div>`}
        return;
      }
      if(!can('rffm.results.read_all'))return;
      pane.innerHTML='<div class="meta">Recuperando resultados federativos…</div>';
      try{
        await loadRffmCachedResults();
        if(teamId!==editingTeamId||key!==clubLoadContextKey()||clubTeamRosterTab!==tab||!pane.isConnected)return;
        pane.innerHTML=rosterSportRffmHtml(tab,team,rffmResultsByTeam.get(teamId));
      }catch(err){if(pane.isConnected&&clubTeamRosterTab===tab)pane.innerHTML=`<div class="rffm-empty">No se han podido consultar los datos federativos: ${esc(String(err.message||err))}</div>`}
    };
    out.querySelectorAll('[data-club-roster-tab]').forEach(b=>b.onclick=()=>showTab(b.dataset.clubRosterTab));
    await showTab(clubTeamRosterTab);
    out.querySelectorAll('.roster-open-player').forEach(b=>b.onclick=()=>openRosterPlayer(b.dataset.playerId,teamId));
    $('#rosterAssignPlayer')?.addEventListener('click',()=>assignUnassignedRosterPlayer(teamId,key));
  }catch(err){out.innerHTML=`<div class="app-status-panel app-status-panel--error">No se ha podido cargar la plantilla: ${esc(String(err.message||err))}</div>`;}
}
async function assignUnassignedRosterPlayer(teamId,contextKey){
  const button=$('#rosterAssignPlayer'),select=$('#rosterUnassignedSelect'),status=$('#rosterAssignmentStatus');
  const playerId=select?.value;
  if(!button||!playerId||!can('players.manage')||!can('structure.manage')||contextKey!==clubLoadContextKey()||teamId!==editingTeamId)return;
  const item=rosterReadSnapshot?.key===rosterListContextKey()?rosterReadSnapshot.rows.find(v=>v.id===playerId&&v.active&&!v.assignment):null;
  const team=dbTeams.find(t=>t.id===teamId);
  if(!item||!team||item.inscription?.categoria_id!==team.categoryId||['pendiente_revision_inicial','devuelta_familia','cancelada'].includes(item.inscription?.estado)||dbContextSeason()?.id!==dbActiveSeason()?.id)return;
  const yes=await showAppConfirm({eyebrow:'PLANTILLA',title:'Asignar jugador',message:`¿Añadir a ${team.name} el jugador ${item.name}?`,confirmLabel:'Asignar'});
  if(!yes||contextKey!==clubLoadContextKey()||teamId!==editingTeamId)return;
  button.disabled=true;select.disabled=true;button.textContent='Asignando…';
  try{
    // Reuse backend 112: one atomic audited operation with profile, CAS and idempotency.
    await perf01aChangeTeamForInscription(item.inscription.id,teamId,'Asignación inicial desde Plantilla');
    invalidateRosterRead();
    if(teamId===editingTeamId&&contextKey===clubLoadContextKey())await renderTeamRoster(teamId);
  }catch(err){if(status){status.hidden=false;status.textContent='No se ha podido asignar: '+String(err.message||err)}}finally{if(button.isConnected){button.disabled=false;select.disabled=false;button.textContent='Añadir a plantilla'}}
}
// Keep only the selected coach team and tab, never an old set of authorized player data.
let coachRosterSelectedTeam=null;
let coachRosterSelectedTab='plantilla';
async function renderAssignedRosters(){
  const out=$('#rostersContent');if(!out)return;
  if(!can('teams.roster.read_assigned')||!can('players.read_assigned')){out.innerHTML='<div class="meta">Perfil sin acceso a plantillas asignadas.</div>';return}
  const key=clubLoadContextKey(),generation=identityContextGeneration;
  out.innerHTML='<div class="meta">Cargando equipos autorizados…</div>';
  try{
    if(!dbCoachesLoaded)await loadSupabaseCoaches();
    const teamIds=[...new Set(activeProfileCoachAssignments().map(a=>a.teamId))].filter(id=>dbTeams.some(t=>t.id===id));
    const list=await rosterAuthorizedPlayers();
    if(key!==clubLoadContextKey()||generation!==identityContextGeneration||activeClubViewId()!=='rostersView')return;
    if(!teamIds.includes(coachRosterSelectedTeam)){coachRosterSelectedTeam=teamIds[0]||null;coachRosterSelectedTab='plantilla'}
    if(!teamIds.length){out.innerHTML='<div class="info-card">No tienes equipos asignados actualmente.</div>';return}
    const teamId=coachRosterSelectedTeam,team=dbTeams.find(t=>t.id===teamId);
    // Defense in depth: the selection comes exclusively from active authorized coach assignments.
    const rows=list.filter(v=>v.active&&v.assignment?.equipo_id===teamId).sort((a,b)=>String(a.name).localeCompare(String(b.name),'es'));
    const canRffm=can('rffm.results.read_assigned');
    const tabs=[['plantilla','Plantilla'],['resultados','Resultados'],['calendario','Calendario']].filter(x=>canRffm||x[0]==='plantilla');
    if(!tabs.some(t=>t[0]===coachRosterSelectedTab))coachRosterSelectedTab='plantilla';
    out.innerHTML=`<div class="roster-team-switch" role="tablist" aria-label="Mis equipos">${teamIds.map(id=>{const t=dbTeams.find(x=>x.id===id);const selected=id===teamId;return `<button type="button" role="tab" class="roster-switch-btn ${selected?'active':''}" aria-selected="${selected}" data-roster-team="${esc(id)}">${esc(t.name)}</button>`}).join('')}</div><article class="roster-team-card roster-team-card--sport"><header class="roster-team-identity"><div><span class="eyebrow dark">${esc(dbCategoryName(team.categoryId))}</span><h2>${esc(team.name)}</h2><span class="meta">Temporada ${esc(dbContextSeason()?.name||dbActiveSeason()?.name||'vigente')} · ${rows.length} jugadores</span></div></header><nav class="roster-sport-tabs" role="tablist" aria-label="Información del equipo">${tabs.map(([tab,label])=>`<button type="button" role="tab" class="roster-sport-tab ${coachRosterSelectedTab===tab?'active':''}" data-roster-tab="${tab}" aria-selected="${coachRosterSelectedTab===tab}">${label}</button>`).join('')}</nav><div class="roster-sport-panel" id="coachRosterTabContent" role="tabpanel" aria-live="polite"></div></article>`;
    out.querySelectorAll('[data-roster-team]').forEach(b=>b.onclick=()=>{if(!teamIds.includes(b.dataset.rosterTeam))return;coachRosterSelectedTeam=b.dataset.rosterTeam;coachRosterSelectedTab='plantilla';renderAssignedRosters()});
    out.querySelectorAll('[data-roster-tab]').forEach(b=>b.onclick=()=>{coachRosterSelectedTab=b.dataset.rosterTab;out.querySelectorAll('[data-roster-tab]').forEach(x=>{const active=x===b;x.classList.toggle('active',active);x.setAttribute('aria-selected',String(active))});renderCoachRosterPane(teamId,rows,key,generation)});
    await renderCoachRosterPane(teamId,rows,key,generation);
  }catch(err){out.innerHTML=`<div class="app-status-panel app-status-panel--error">No se han podido consultar las plantillas: ${esc(String(err.message||err))}</div>`}
}
async function renderCoachRosterPane(teamId,rows,key,generation){
  const panel=$('#coachRosterTabContent');
  if(!panel||!can('teams.roster.read_assigned')||!activeProfileCoachAssignments().some(x=>x.teamId===teamId))return;
  const tab=coachRosterSelectedTab;
  if(tab==='plantilla'){
    panel.innerHTML='<div class="meta">Cargando posiciones de la plantilla…</div>';
    try{
      const enriched=await coachPlayerLoadPositions(teamId,rows,key,generation);
      if(!enriched||!panel.isConnected||coachRosterSelectedTeam!==teamId||coachRosterSelectedTab!==tab||activeClubViewId()!=='rostersView')return;
      const withPhotos=await coachRosterWithPortraits(enriched,key,generation);
      if(!withPhotos||!panel.isConnected||coachRosterSelectedTeam!==teamId||coachRosterSelectedTab!==tab)return;
      panel.innerHTML=(withPhotos.some(r=>r.trackingUnavailable)?'<p class="meta">Seguimiento deportivo pendiente de activar en la base de datos.</p>':'')+rosterSportPlayersHtml(withPhotos,{groupByPosition:!withPhotos.some(r=>r.trackingUnavailable)});
      coachPlayerBindButtons(panel,enriched,teamId,key);
    }catch(err){if(panel.isConnected)panel.innerHTML=`<div class="app-status-panel app-status-panel--error">No se han podido consultar las posiciones: ${esc(String(err.message||err))}</div>`}
    return;
  }
  if(!['resultados','calendario'].includes(tab)||!can('rffm.results.read_assigned'))return;
  await renderCoachRosterFederation(teamId,tab,key,generation,panel);
}
async function renderCoachRosterFederation(teamId,tab,key,generation,panel){
  if(!panel?.isConnected||!can('rffm.results.read_assigned')||!activeProfileCoachAssignments().some(x=>x.teamId===teamId))return;
  panel.innerHTML='<div class="meta">Recuperando información RFFM autorizada…</div>';
  try{
    await loadRffmCachedResults();
    if(key!==clubLoadContextKey()||generation!==identityContextGeneration||activeClubViewId()!=='rostersView'||coachRosterSelectedTeam!==teamId||coachRosterSelectedTab!==tab||!panel.isConnected)return;
    const team=dbTeams.find(t=>t.id===teamId);
    const content=rosterSportRffmHtml(tab,team,rffmResultsByTeam.get(teamId));
    panel.innerHTML=content;
  }catch(err){
    if(key===clubLoadContextKey()&&generation===identityContextGeneration&&coachRosterSelectedTeam===teamId&&coachRosterSelectedTab===tab&&panel.isConnected){
      const message=`<div class="rffm-empty">No se han podido consultar los datos federativos: ${esc(String(err.message||err))}</div>`;
      panel.innerHTML=message;
    }
  }
}
let inactiveHistorySnapshot=null;
async function renderInactiveHistory(){
  const out=$('#historyPlayersContent');if(!out)return;
  if(!can('players.read_all')){out.innerHTML='<div class="meta">No autorizado.</div>';return}
  const key=clubLoadContextKey(),gen=identityContextGeneration;
  out.innerHTML='<div class="meta">Consultando bajas del club…</div>';
  try{
    let raw=inactiveHistorySnapshot?.key===key?inactiveHistorySnapshot.raw:null;
    if(!raw){const response=await sb.from('jugadores').select('id,persona_id,fecha_alta,fecha_baja,motivo_baja').eq('activo',false).limit(1000);if(response.error)throw response.error;raw=response.data||[];}
    if(raw.length>=1000)throw new Error('El histórico supera el límite de consulta y requiere paginación segura.');
    const ids=raw.map(x=>x.persona_id).filter(Boolean);
    const people=inactiveHistorySnapshot?.key===key?inactiveHistorySnapshot.people:[];for(let i=people.length?ids.length:0;i<ids.length;i+=100){const res=await sb.from('personas').select('id,nombre,primer_apellido,segundo_apellido').in('id',ids.slice(i,i+100));if(res.error)throw res.error;people.push(...(res.data||[]));}
    if(!inactiveHistorySnapshot||inactiveHistorySnapshot.key!==key)inactiveHistorySnapshot={key,raw,people};
    const byId=new Map(people.map(p=>[p.id,p]));
    if(key!==clubLoadContextKey()||gen!==identityContextGeneration||activeClubViewId()!=='historyView')return;
    const q=String($('#historyPlayerSearch')?.value||'').trim().toLowerCase();
    const selected=raw.map(p=>{const person=byId.get(p.persona_id)||{};return {...p,display:[person.nombre,person.primer_apellido,person.segundo_apellido].filter(Boolean).join(' ')}}).filter(p=>p.display.toLowerCase().includes(q));
    out.innerHTML=`<div class="meta">${selected.length} jugadores inactivos · Consulta histórica de solo lectura</div><div class="table-wrap"><table><thead><tr><th>Jugador</th><th>Alta</th><th>Baja</th><th>Motivo</th><th>Trayectoria</th></tr></thead><tbody>${selected.map(p=>`<tr><td><strong>${esc(p.display)}</strong></td><td>${fmt(p.fecha_alta)}</td><td>${fmt(p.fecha_baja)}</td><td>${esc(p.motivo_baja||'—')}</td><td><button class="secondary tiny roster-history-detail" data-player-id="${esc(p.id)}">Ver temporadas</button></td></tr>`).join('')||'<tr><td colspan="5">Sin resultados.</td></tr>'}</tbody></table></div><div id="historyTrajectory" role="status"></div>`;
    out.querySelectorAll('.roster-history-detail').forEach(b=>b.onclick=()=>renderPlayerHistoricalSeasons(b.dataset.playerId));
  }catch(err){out.innerHTML=`<div class="app-status-panel app-status-panel--error">Error al consultar histórico: ${esc(String(err.message||err))}</div>`}
}
async function renderPlayerHistoricalSeasons(playerId){
  if(!can('players.read_all'))return;
  const out=$('#historyTrajectory');if(!out)return;
  const key=clubLoadContextKey();out.innerHTML='<div class="meta">Consultando temporadas…</div>';
  try{
    const {data,error}=await sb.from('inscripciones').select('id,temporada_id,categoria_id,estado,fecha_solicitud').eq('jugador_id',playerId).order('fecha_solicitud',{ascending:false}).limit(100);
    if(error)throw error;if((data||[]).length>=100)throw new Error('Historial de inscripciones en límite de página.');
    const insIds=(data||[]).map(i=>i.id);let assignments=[],teamLabels=new Map();
    if(insIds.length){
      const a=await sb.from('asignaciones_jugador_equipo').select('inscripcion_id,equipo_id,fecha_desde,fecha_hasta').in('inscripcion_id',insIds).limit(1000);
      if(a.error)throw a.error;if((a.data||[]).length>=1000)throw new Error('Historial de asignaciones en límite de página.');
      assignments=a.data||[];
      const teamIds=[...new Set(assignments.map(x=>x.equipo_id).filter(Boolean))];
      for(let i=0;i<teamIds.length;i+=100){const names=await sb.from('equipos').select('id,nombre').in('id',teamIds.slice(i,i+100));if(names.error)throw names.error;for(const t of names.data||[])teamLabels.set(t.id,t.nombre)}
    }
    if(key!==clubLoadContextKey()||activeClubViewId()!=='historyView')return;
    out.innerHTML=`<div class="person-admin-card"><h3>Historial de inscripciones y equipos</h3>${(data||[]).map(i=>{const teams=assignments.filter(a=>a.inscripcion_id===i.id).sort((a,b)=>String(b.fecha_desde).localeCompare(String(a.fecha_desde)));return `<div class="history-item"><strong>${esc(dbSeasons.find(s=>s.id===i.temporada_id)?.name||'Temporada anterior')}</strong><span>${esc(dbCategoryName(i.categoria_id))} · ${esc(i.estado||'—')}</span>${teams.map(t=>`<div class="meta">${esc(teamLabels.get(t.equipo_id)||'Equipo histórico')} · ${esc(fmt(t.fecha_desde))} → ${t.fecha_hasta?esc(fmt(t.fecha_hasta)):'Actual'}</div>`).join('')}</div>`}).join('')||'<div class="meta">Sin inscripciones registradas.</div>'}</div>`;
  }catch(err){out.textContent='Error consultando trayectoria: '+String(err.message||err)}
}
async function openRosterPlayer(playerId,returnTeamId=null){
  if(!can('players.read_all')||!can('players.manage')||!can('structure.manage')||
     activeClubViewId()!=='structureView')return;
  const key=clubLoadContextKey(),dialog=$('#adminPlayerModal');
  if(!dialog||dialog.open)return;
  if(returnTeamId&&editingTeamId===returnTeamId)closeTeamModal();
  // The full administrative detail is only loaded when Club explicitly opens
  // a player. Keep Estructura active so closing the dialog cannot jump to Fichas.
  const restore=()=>{
    if(!returnTeamId||key!==clubLoadContextKey()||activeClubViewId()!=='structureView'||
       !dbTeams.some(t=>t.id===returnTeamId)||!can('structure.manage'))return;
    openTeamEdit(returnTeamId);setTeamConfigTab('roster');renderTeamRoster(returnTeamId);
  };
  try{
    const readKey=rosterListContextKey(),serial=++fichasDetailSerial;
    const base=rosterReadSnapshot?.key===readKey?rosterReadSnapshot.rows.find(v=>v.id===playerId):null;
    if(!base)throw new Error('El jugador ya no figura en la plantilla autorizada. Actualiza la vista.');
    const detail=await fetchFastFichasDetail(base);
    if(key!==clubLoadContextKey()||readKey!==rosterListContextKey()||
       serial!==fichasDetailSerial||activeClubViewId()!=='structureView')return;
    fichasDetail={key:readKey,id:playerId,value:detail};fichasDetailStale=false;
    await openRemoteAdminPlayer(playerId);
    if(dialog.open)dialog.addEventListener('close',restore,{once:true});
  }catch(err){console.error('Apertura de ficha desde Estructura',err);
    if(key===clubLoadContextKey()&&activeClubViewId()==='structureView')
      await showAppConfirm({mode:'info',tone:'warning',eyebrow:'ESTRUCTURA',
        title:'No se pudo abrir la ficha',message:String(err.message||err),confirmLabel:'Cerrar'});
  }
}
async function renderStructureUnassigned(){
  const out=$('#structureUnassignedContent');if(!out||!can('structure.manage')||!can('players.read_all'))return;
  const key=clubLoadContextKey();out.textContent='Consultando jugadores sin equipo…';
  try{
    const list=await rosterAuthorizedPlayers();if(key!==clubLoadContextKey()||activeClubViewId()!=='structureView')return;
    if(dbContextSeason()?.id!==dbActiveSeason()?.id){out.innerHTML='<div class="info-card">Selecciona la temporada vigente para gestionar asignaciones. Los históricos se consultan desde Histórico.</div>';return}
    const rows=list.filter(v=>v.active&&!v.assignment&&v.inscription?.estado!=='cancelada');
    out.innerHTML=`<div class="meta">${rows.length} jugadores activos sin equipo en la temporada vigente</div><div class="roster-player-grid">${rows.map(v=>`<div class="roster-player-card"><div><strong>${esc(v.name)}</strong><div class="meta">${esc(v.categoryName)} · ${esc(rosterStatus(v))}</div></div><button type="button" class="secondary tiny structure-unassigned-open" data-player-id="${esc(v.id)}">Abrir ficha</button></div>`).join('')||'<div class="meta">No hay jugadores pendientes de equipo.</div>'}</div>`;
    out.querySelectorAll('.structure-unassigned-open').forEach(b=>b.onclick=()=>openRosterPlayer(b.dataset.playerId));
  }catch(err){out.innerHTML=`<div class="app-status-panel app-status-panel--error">No se ha podido cargar la cola: ${esc(String(err.message||err))}</div>`}
}
function setTeamConfigTab(tab){const modal=$('#teamModal');if(modal?._modalSelectTab){modal._modalSelectTab(tab);return}$$('[data-team-config-tab]').forEach(b=>b.classList.toggle('active',b.dataset.teamConfigTab===tab));$$('[data-team-config-panel]').forEach(p=>p.hidden=p.dataset.teamConfigPanel!==tab)}
function fillTeamRffmPane(teamId){const t=dbTeams.find(x=>x.id===teamId),x=rffmIntegrationFor(teamId),f=$('#teamRffmForm');if(!t||!f)return;selectedRffmTeamId=teamId;f.reset();f.elements.rffm_season_id.value=x?.config?.season_id||'22';f.elements.competition_id.value=x?.competition_id||'';f.elements.group_id.value=x?.group_id||'';f.elements.game_type.value=x?.game_type||(t.modality==='F11'?'1':t.modality==='F7'?'2':'4');f.elements.external_team_id.value=x?.external_team_id||'';f.elements.activo.value=x?.activo===false?'no':'yes';const status=$('#teamRffmValidationStatus');if(x?.ultima_validacion_ok===true)ModalUI.setStatus(status,{tone:'success',title:'Conexión verificada',message:`Última comprobación: ${new Date(x.ultima_validacion_at).toLocaleString('es-ES')}${x.ultima_validacion_mensaje?' · '+x.ultima_validacion_mensaje:''}`});else if(x?.ultima_validacion_ok===false)ModalUI.setStatus(status,{tone:'danger',title:'Error de conexión',message:x.ultima_validacion_mensaje||'Revisa los parámetros RFFM y vuelve a probar.'});else ModalUI.setStatus(status,{tone:'warning',title:'Pendiente de comprobar',message:'Guarda la configuración y utiliza “Probar conexión” antes de consultar resultados.'});ModalUI.setActionEnabled($('#consultTeamRffm'),x?.ultima_validacion_ok===true,'Primero valida correctamente la conexión RFFM.');const out=$('#teamRffmResult');if(out)out.innerHTML=''}
function renderTeamRffmResult(teamId){const out=$('#teamRffmResult');if(!out)return;const d=rffmResultsByTeam.get(teamId);out.innerHTML=!d?'':d.error?`<div class="info-card">${esc(d.error)}</div>`:`<article class="rffm-result-card">${rffmClassificationHtml(d.classification)}${rffmMatchHtml(d.lastMatch,'ÚLTIMO PARTIDO')}${rffmMatchHtml(d.nextMatch,'PRÓXIMO PARTIDO')}</article>`}
function openTeamEdit(id){
  clubTeamRosterTab='plantilla';
  editingTeamId=id;
  const remote=dbStructureLoaded;
  const t=remote?dbTeams.find(x=>x.id===id):teams.find(x=>x.id===id);if(!t)return;
  fillTeamCategorySelect();
  const f=$('#teamForm'),c=remote?dbEconomicConfigs.find(x=>x.equipo_id===id):null;
  f.elements.name.value=t.name||'';f.elements.categoryId.value=t.categoryId||'';f.elements.code.value=t.code||'';f.elements.modality.value=t.modality||'';f.elements.gender.value=t.gender||'';f.elements.active.value=t.active?'yes':'no';
  f.elements.amount.value=c?.importe_inscripcion??'';f.elements.installments.value=c?.admite_fraccionamiento===false?'no':'yes';f.elements.required.value=c?.requiere_pago_ficha===false?'no':'yes';f.elements.notes.value=c?.observaciones||'';
  const sportsEditable=can('structure.manage');['name','categoryId','code','modality','gender','active'].forEach(n=>{if(f.elements[n])f.elements[n].disabled=remote&&!sportsEditable});
  ['amount','installments','required','notes'].forEach(n=>{if(f.elements[n])f.elements[n].disabled=remote&&!can('economy.config.manage')});
  $('#teamModalSeason').textContent=remote?`Temporada ${dbContextSeason()?.name||''} · ${currentRole==='club'?'Gestión deportiva del club':'Administración'}`:`Temporada ${seasonName(currentSeasonId)}`;
  $('#teamModalTitle').textContent=t.name||'Editar equipo';
  const teamModal=$('#teamModal'),closeTeam=$('#closeTeamModal'),cancelTeam=$('#cancelTeam'),teamForm=$('#teamForm');
  if(closeTeam)closeTeam.onclick=()=>teamModal?.close();
  if(cancelTeam)cancelTeam.onclick=()=>teamModal?.close();
  if(teamForm)teamForm.onsubmit=e=>{e.preventDefault();saveUnifiedTeam(e.currentTarget)};
  ModalUI.enhance(teamModal,{size:'wide'});ModalUI.bindTabs(teamModal,{tabSelector:'[data-modal-tab]',panelSelector:'[data-modal-panel]'});setTeamConfigTab('club');fillTeamRffmPane(id);
  {const tab=teamModal.querySelector('[data-team-config-tab="roster"]');if(tab)tab.onclick=()=>renderTeamRoster(id);}
  teamModal?.showModal()
}
function fillTeamCategorySelect(){const s=$('#teamCategorySelect'),source=dbStructureLoaded?dbCategories:categories;s.innerHTML=source.filter(c=>c.active).map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}
async function saveUnifiedTeam(form){
  const fd=new FormData(form),remote=dbStructureLoaded;
  if(remote){
    if(!editingTeamId||!can('structure.manage'))return;
    const button=form.querySelector('button[type="submit"]');if(button){button.disabled=true;button.textContent='Guardando…'}
    try{
      if(can('structure.manage')){
        const payload={nombre:String(fd.get('name')||'').trim(),categoria_id:fd.get('categoryId'),codigo:String(fd.get('code')||'').trim()||null,modalidad:String(fd.get('modality')||'')||null,genero:String(fd.get('gender')||'')||null,activo:fd.get('active')==='yes'};
        if(!payload.nombre){showAppMessage('Indica el nombre del equipo.');return}
        const {error}=await sb.from('equipos').update(payload).eq('id',editingTeamId);if(error)throw error;
      }
      const amountRaw=String(fd.get('amount')??'').trim();
      if(can('economy.config.manage')&&amountRaw!==''){
        const amount=Number(amountRaw);if(!Number.isFinite(amount)||amount<0){showAppMessage('Indica un importe válido.');return}
        const {error}=await sb.rpc('configurar_economia_equipo',{p_equipo_id:editingTeamId,p_importe_inscripcion:amount,p_admite_fraccionamiento:fd.get('installments')==='yes',p_requiere_pago_ficha:fd.get('required')==='yes',p_observaciones:String(fd.get('notes')||'').trim()||null});if(error)throw error;
      }
      await loadSupabaseStructure();if(can('economy.config.manage'))await loadEconomicConfigs();await renderRemoteClub();$('#teamModal').close();renderStructure();await showAppConfirm({mode:'info',tone:'success',eyebrow:'EQUIPO',title:'Equipo guardado',message:'Los cambios autorizados del equipo se han guardado correctamente.',confirmLabel:'Aceptar'});
    }catch(err){showAppMessage(`No se ha podido guardar el equipo: ${err.message||err}`)}finally{if(button){button.disabled=false;button.textContent='Guardar equipo'}}
    return;
  }
  if(currentRole!=='admin')return;
  if(editingTeamId){const t=teams.find(x=>x.id===editingTeamId);Object.assign(t,{name:fd.get('name'),categoryId:fd.get('categoryId'),code:fd.get('code')||'',modality:fd.get('modality')||'',gender:fd.get('gender')||'',active:fd.get('active')==='yes'})}else teams.push({id:uid('t'),seasonId:currentSeasonId,name:fd.get('name'),categoryId:fd.get('categoryId'),code:fd.get('code')||'',modality:fd.get('modality')||'',gender:fd.get('gender')||'',active:fd.get('active')==='yes'});saveTeams();recordAudit('Equipo actualizado','',fd.get('name'));closeTeamModal();renderStructure();renderCoaches();
}

function renderUserAssignments(){renderAssignmentList('#clubUserAssignmentsList',pendingUserAssignments,'remove-user-assignment');$$('.remove-user-assignment').forEach(b=>b.onclick=()=>{pendingUserAssignments.splice(+b.dataset.index,1);renderUserAssignments()})}
function syncCoachUserFields(){const role=$('#clubUserRole'),fields=$('#coachUserFields');if(!role||!fields)return;const x=role.value==='coach';fields.classList.toggle('hidden',!x);if(x){fillAssignmentTeamSelect('#clubUserAssignmentTeam');renderUserAssignments()}}

// REG-PEOPLE I2: onboarding uses Supabase as its only identity store.
// A different device resumes solely from the linked Auth account and Persona row.
function regPeopleShowOnboarding(){
  hideSessionRestoring();
  $('#authScreen').classList.add('hidden');$('#appShell').classList.add('hidden');
  $('#regPeopleOnboarding').classList.remove('hidden');
  $('#regPeopleDeferred').hidden=true;
  $('#regPeopleHeading').textContent='Completar mi cuenta';
  $('#regPeoplePostponeTop').hidden=false;
  $('#regPeopleIdentityProof').hidden=false;
  $('#regPeoplePostpone').hidden=false;
  const identity=Boolean(currentUser?.identityPending);
  if(identity){
    const birthInput=$('#regPeopleIdentityForm [name="birth"]');
    const declaredBirth=String(currentUser?.signupBirth||'');
    if(birthInput){birthInput.readOnly=Boolean(declaredBirth);if(declaredBirth)birthInput.value=declaredBirth;}
  }
  const needDoc=!identity&&!currentUser?.documentNumber;
  $('#regPeopleIdentityForm').hidden=!identity;
  $('#regPeopleDocumentResumeForm').hidden=!needDoc;
  $('#regPeopleChoices').hidden=identity||needDoc;
  $('#regPeopleWelcome').textContent=identity?'Tu correo está verificado. Completa tu identidad y documento propios para continuar.':needDoc?'Tu Persona existe, pero falta completar su DNI/NIE para activar nuevas funciones.':`Identidad de ${currentUser?.name||'tu cuenta'} confirmada. Puedes acumular funciones personales.`;
  $('#regPeopleReturnToApp').hidden=!availableRoles(currentUser).length;
  $('#regPeopleTutorDocForm').hidden=true;
  $('#regPeoplePlayerApplyPanel').hidden=true;
  $('#regPeopleAccountOnlyMessage').hidden=true;
  if(!identity&&!needDoc){for(const id of ['regPeopleGuardianChoice','regPeoplePlayerChoice']){const b=$('#'+id);if(b)b.disabled=true;}}
  regPeopleRefreshAccreditation().catch(err=>{const panel=$('#regPeopleProofStatus');if(panel)panel.textContent='No se ha podido comprobar la acreditación: '+String(err.message||err);});
}
async function regPeopleReloadIdentity(){
  const {data,error}=await sb.auth.getUser();if(error||!data?.user)throw error||new Error('La sesión no está disponible.');
  currentUser=await loadSupabaseIdentity(data.user);
  return currentUser;
}
async function regPeopleActivateProfile(code){
  const {error}=await sb.rpc('reg_people_activar_perfil_v1',{p_perfil:code});
  if(error)throw error;
  await regPeopleReloadIdentity();
  currentRole=code==='tutor'?'family':'player';
  localStorage.setItem(K.sessionRole,currentRole);
}
async function regPeopleEnterApp(){
  const roles=availableRoles(currentUser);
  if(!roles.length){regPeopleShowOnboarding();$('#regPeopleAccountOnlyMessage').hidden=false;return;}
  currentRole=roles.includes(currentRole)?currentRole:roles[0];
  await loadSupabaseStructure();$('#regPeopleOnboarding').classList.add('hidden');showApp();
}
// REG-PEOPLE 127: identity evidence uses the existing private federation bucket,
// with a separate Person path, RLS and an admin-reviewed public.documentos row.
async function regPeopleRefreshAccreditation(){
  const panel=$('#regPeopleIdentityProof'),upload=$('#regPeopleProofUploadForm'),status=$('#regPeopleProofStatus');
  if(!panel||!upload||!status)return;
  const personId=currentUser?.personId;
  if(!personId||currentUser?.identityPending||!currentUser?.documentNumber){panel.hidden=true;return;}
  const {data,error}=await sb.rpc('reg_people_estado_acreditacion_v1');
  if(error)throw error;
  if(currentUser?.personId!==personId)return;
  const required=data?.requerida===true,verified=data?.validada===true,state=String(data?.estado||'sin_documento');
  panel.hidden=false; // Existing adults may optionally supply evidence for federation without losing prior roles.
  upload.hidden=verified||state==='en_revision';
  for(const id of ['regPeopleGuardianChoice','regPeoplePlayerChoice']){
    const b=$('#'+id);if(b){b.disabled=required&&!verified;b.title=b.disabled?'Primero debe validar el club tu identidad.':'';}
  }
  status.textContent=!required&&state==='sin_documento'?'Cuenta anterior: tus funciones siguen vigentes. Si el club necesita tu documento para un trámite federativo, puedes aportarlo de forma voluntaria.':
    verified?'Identidad validada por el club. Puedes solicitar funciones personales.':
    state==='en_revision'?'Documento recibido. Pendiente de comprobación por Administración; puedes conservar tu cuenta mientras tanto.':
    state==='rechazado'?'Documento rechazado: '+String(data?.motivo_rechazo||'Solicita información al club y aporta otro documento.'):
    'Pendiente de acreditación. Para activar Tutor/Familia o Jugador adulto, adjunta tu DNI/NIE y espera su revisión.';
}
$('#regPeopleProofUploadForm').onsubmit=async e=>{
  e.preventDefault();const f=e.currentTarget,button=f.querySelector('button[type="submit"]'),file=$('#regPeopleProofFile')?.files?.[0];
  if(!file||!currentUser?.personId)return;
  if(file.size<=0||file.size>5242880){showAppMessage('El documento debe tener entre 1 byte y 5 MB.');return;}
  const extension=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'})[file.type];
  if(!extension){showAppMessage('Solo se aceptan PDF, JPG, PNG o WEBP.');return;}
  const path=`identidades/${currentUser.personId}/${crypto.randomUUID()}.${extension}`;
  button.disabled=true;button.textContent='Enviando…';
  try{
    const {error:uploadErr}=await sb.storage.from('documentacion-federativa').upload(path,file,{contentType:file.type,upsert:false});
    if(uploadErr)throw uploadErr;
    const {error}=await sb.rpc('reg_people_registrar_acreditacion_v1',{p_storage_path:path,p_nombre_original:file.name,p_mime_type:file.type});
    if(error){
      try{await sb.storage.from('documentacion-federativa').remove([path]);}catch(cleanupErr){console.warn('Acreditación no vinculada: limpieza de subida no confirmada',cleanupErr);}
      throw error;
    }
    f.reset();await regPeopleRefreshAccreditation();
    showAppMessage('Documento recibido. Administración revisará tu identidad antes de habilitar funciones adultas.');
  }catch(err){showAppMessage('No se pudo tramitar la acreditación: '+String(err.message||err));}
  finally{button.disabled=false;button.textContent='Enviar documento para revisión';}
};
$('#regPeopleIdentityForm').onsubmit=async e=>{
  e.preventDefault();const f=e.currentTarget,fd=new FormData(f),btn=f.querySelector('button[type="submit"]');
  if(ageOn(String(fd.get('birth')||''))<18||ageOn(String(fd.get('birth')||''))===null){showAppMessage('Solo las personas mayores de edad pueden crear una cuenta.');return;}
  btn.disabled=true;try{
    const docType=String(fd.get('documentType')||''),docNumber=normDni(fd.get('documentNumber'));
    const docError=validateSpanishIdentity(docType,docNumber,{required:true});if(docError)throw new Error(docError);
    const {error}=await sb.rpc('reg_people_crear_identidad_con_documento_v2',{
      p_nombre:String(fd.get('firstName')||'').trim(),p_primer_apellido:String(fd.get('surname1')||'').trim(),
      p_segundo_apellido:String(fd.get('surname2')||'').trim()||null,p_fecha_nacimiento:String(fd.get('birth')||''),
      p_telefono:String(fd.get('phone')||'').trim()||null,p_tipo:docType,p_numero:docNumber});
    if(error)throw error;
    await regPeopleReloadIdentity();f.reset();regPeopleShowOnboarding();
  }catch(err){showAppMessage(String(err?.message||err).includes('REG_PEOPLE_IDENTITY_REVIEW_REQUIRED')?'La identidad necesita revisión del club. Contacta con administración; no crees otra cuenta.':`No se pudo completar tu identidad: ${err.message||err}`)}finally{btn.disabled=false;}
};
$('#regPeopleGuardianChoice').onclick=async()=>{
  if(currentUser?.documentNumber&&['dni','nie'].includes(currentUser?.documentType)){try{await regPeopleActivateProfile('tutor');await regPeopleEnterApp()}catch(err){showAppMessage(`No se pudo activar Tutor/Familia: ${err.message||err}`)}}
  else{$('#regPeopleTutorDocForm').hidden=false;$('#regPeoplePlayerApplyPanel').hidden=true;$('#regPeopleAccountOnlyMessage').hidden=true;}
};
$('#regPeopleCancelTutor').onclick=()=>{$('#regPeopleTutorDocForm').hidden=true};
$('#regPeopleTutorDocForm').onsubmit=async e=>{
  e.preventDefault();const f=e.currentTarget,fd=new FormData(f),btn=f.querySelector('button[type="submit"]'),type=String(fd.get('documentType')||''),number=normDni(fd.get('documentNumber'));
  const error=validateSpanishIdentity(type,number,{required:true});if(error){showAppMessage(error);return;}
  btn.disabled=true;try{
    const {error:docError}=await sb.rpc('reg_people_documento_tutor_v1',{p_tipo:type,p_numero:number});if(docError)throw docError;
    await regPeopleActivateProfile('tutor');f.reset();await regPeopleEnterApp();
  }catch(err){showAppMessage(`No se pudo activar Tutor/Familia: ${String(err.message||err).includes('REG_PEOPLE_IDENTITY_REVIEW_REQUIRED')?'Documento pendiente de revisión por el club.':err.message||err}`)}finally{btn.disabled=false;}
};
$('#regPeopleDocumentResumeForm').onsubmit=async e=>{
  e.preventDefault();const f=e.currentTarget,fd=new FormData(f),btn=f.querySelector('button[type="submit"]');
  const kind=String(fd.get('documentType')||''),number=normDni(fd.get('documentNumber'));
  const error=validateSpanishIdentity(kind,number,{required:true});if(error){showAppMessage(error);return;}
  btn.disabled=true;try{const {error:rpcError}=await sb.rpc('reg_people_documento_tutor_v1',{p_tipo:kind,p_numero:number});if(rpcError)throw rpcError;
    await regPeopleReloadIdentity();f.reset();regPeopleShowOnboarding();
  }catch(err){showAppMessage('No se pudo guardar el documento: '+(String(err.message||err).includes('REG_PEOPLE_IDENTITY_REVIEW_REQUIRED')?'La coincidencia exige revisión por administración.':String(err.message||err)));}
  finally{btn.disabled=false;}
};
$('#regPeoplePlayerChoice').onclick=async()=>{
  try{await regPeopleActivateProfile('jugador');regPeopleShowOnboarding();$('#regPeoplePlayerApplyPanel').hidden=false;}
  catch(err){showAppMessage(`No se pudo activar Jugador: ${err.message||err}`)}
};
$('#regPeoplePlayerApply').onclick=async()=>{
  const b=$('#regPeoplePlayerApply');b.disabled=true;
  try{const {error}=await sb.rpc('crear_inscripcion_jugador_adulto');if(error)throw error;
    await regPeopleEnterApp();showAppMessage('Solicitud de inscripción registrada. Ya puedes consultar tu ficha.');
  }catch(err){showAppMessage(`No se pudo solicitar la inscripción: ${err.message||err}`)}finally{b.disabled=false;}
};
$('#regPeoplePlayerSkip').onclick=()=>regPeopleEnterApp();
$('#regPeopleAccountOnly').onclick=()=>{$('#regPeopleTutorDocForm').hidden=true;$('#regPeoplePlayerApplyPanel').hidden=true;$('#regPeopleAccountOnlyMessage').hidden=false;};
$('#regPeopleReturnToApp').onclick=()=>regPeopleEnterApp();
$('#regPeopleLogout').onclick=async()=>{await tracedSignOut('reg_people_logout',{scope:'local'});clearAppSessionPolicy();currentUser=null;currentRole=null;$('#regPeopleOnboarding').classList.add('hidden');showAuth('login')};
// A role-free account is valid: postponing never grants a role or creates a Person.
function regPeopleHasUnsavedIdentity(){
  return ['regPeopleIdentityForm','regPeopleDocumentResumeForm','regPeopleTutorDocForm'].some(id=>{
    const form=$('#'+id);if(!form||form.hidden)return false;
    return [...form.querySelectorAll('input:not([type="hidden"]),select')].some(input=>{
      if(input.readOnly||input.disabled)return false;
      if(input.tagName==='SELECT')return input.selectedIndex>0;
      return Boolean(String(input.value||'').trim());
    });
  }) || Boolean($('#regPeopleProofFile')?.files?.length);
}
async function regPeoplePostpone(){
  if(regPeopleHasUnsavedIdentity()){
    const confirmed=await showAppConfirm({title:'Completar más tarde',message:'Los datos que no hayas guardado se perderán. ¿Quieres completar tu cuenta más tarde?',confirmLabel:'Completar más tarde',cancelLabel:'Seguir editando'});
    if(!confirmed)return;
  }
  const roles=availableRoles(currentUser);
  if(roles.length){regPeopleEnterApp().catch(err=>showAppMessage('No se pudo volver a tus perfiles: '+String(err.message||err)));return;}
  // Stay signed in on a minimal account screen; do not reveal restricted appShell.
  for(const id of ['regPeopleIdentityForm','regPeopleDocumentResumeForm','regPeopleChoices','regPeopleIdentityProof','regPeopleTutorDocForm','regPeoplePlayerApplyPanel','regPeopleAccountOnlyMessage']){
    const element=$('#'+id);if(element)element.hidden=true;
  }
  $('#regPeopleDeferred').hidden=false;
  $('#regPeoplePostpone').hidden=true;
  $('#regPeopleWelcome').textContent='Puedes continuar más tarde desde esta cuenta.';
  $('#regPeopleHeading').textContent='Mi cuenta';
  $('#regPeoplePostponeTop').hidden=true;
}
$('#regPeoplePostpone').onclick=regPeoplePostpone;
$('#regPeoplePostponeTop').onclick=regPeoplePostpone;
$('#regPeopleResume').onclick=()=>{ $('#regPeopleHeading').textContent='Completar mi cuenta';$('#regPeoplePostponeTop').hidden=false;regPeopleShowOnboarding(); };
$('#accountManageIdentityFunctions').onclick=()=>{ModalUI.close($('#accountProfileModal'));regPeopleShowOnboarding();};

const REG_PEOPLE_LEGAL_VERSION='REG-2026-12-31-v2';
const regPeopleSignupBirthInput=$('#familySignupForm [name="signupBirth"]');
if(regPeopleSignupBirthInput){
  const validateSignupAge=()=>{
    const message=regPeopleSignupBirthInput.value?regPeoplePublicSignupBirthError(regPeopleSignupBirthInput.value):'';
    regPeopleSignupBirthInput.setCustomValidity(message);
    const hint=$('#regPeopleSignupBirthHint');
    if(hint)hint.textContent=message||'El alta pública está reservada a mayores de 18 años. Si eres menor, solicita al club el procedimiento autorizado con tu tutor.';
  };
  regPeopleSignupBirthInput.addEventListener('input',validateSignupAge);
  regPeopleSignupBirthInput.addEventListener('change',validateSignupAge);
}

let regPeopleLegalReachedEnd=false;
const regPeopleLegalModal=$('#regPeopleLegalModal');
if(regPeopleLegalModal){
  ModalUI.mount(regPeopleLegalModal,{size:'wide',eyebrow:'Información legal',title:'Condiciones de uso y protección de datos',
    subtitle:'Versión '+REG_PEOPLE_LEGAL_VERSION,
    body:'<div class="reg-legal-scroll" id="regPeopleLegalScroll" tabindex="0" role="region" aria-label="Texto completo de las condiciones"></div><p class="meta" id="regPeopleLegalScrollHint">Desplázate hasta el final del texto para habilitar la aceptación.</p>',
    actions:[{id:'regPeopleLegalCancel',label:'Volver'},{id:'regPeopleLegalAccept',label:'He leído y acepto',primary:true}]});
  const content=$('#regPeopleLegalScroll'),template=$('#regPeopleLegalTemplate');
  if(template&&content)content.append(template.content.cloneNode(true));
  const accept=$('#regPeopleLegalAccept');accept.disabled=true;
  const evaluateEnd=()=>{if(!content)return;const atEnd=content.scrollTop+content.clientHeight>=content.scrollHeight-8;
    if(atEnd){regPeopleLegalReachedEnd=true;accept.disabled=false;$('#regPeopleLegalScrollHint').textContent='Has llegado al final. Puedes aceptar o volver.';}};
  content?.addEventListener('scroll',evaluateEnd);
  $('#regPeopleLegalCancel').onclick=()=>ModalUI.close(regPeopleLegalModal);
  $('#regPeopleLegalAccept').onclick=()=>{if(!regPeopleLegalReachedEnd)return;const box=$('#familySignupForm [name="termsAccepted"]');if(box){box.disabled=false;box.checked=true;box.dataset.acceptedVersion=REG_PEOPLE_LEGAL_VERSION;}
    ModalUI.close(regPeopleLegalModal);};
  $('#openRegPeopleLegal').onclick=()=>{regPeopleLegalReachedEnd=false;accept.disabled=true;const box=$('#familySignupForm [name="termsAccepted"]');if(box){box.checked=false;box.disabled=true;delete box.dataset.acceptedVersion;}
    content.scrollTop=0;$('#regPeopleLegalScrollHint').textContent='Desplázate hasta el final del texto para habilitar la aceptación.';
    ModalUI.open(regPeopleLegalModal);evaluateEnd();};
}
$('#showLogin').onclick=()=>showAuth('login');$('#showFamilySignup').onclick=()=>showAuth('signup');
$('#loginForm').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget;if(!sb){showAppMessage('No se ha podido cargar Supabase.');return;}
  const fd=new FormData(form),email=String(fd.get('email')||'').trim(),password=String(fd.get('password')||'');
  const submit=form.querySelector('button[type="submit"]');submit.disabled=true;clearConfirmationContext();
  try{
    const {data,error}=await sb.auth.signInWithPassword({email,password});if(error)throw error;
    resetSensitiveContextForIdentityChange('Cargando datos del usuario…');clearAppSessionPolicy();persistSessionActivity(Date.now(),true);
    const ready=await prepareAuthenticatedUser(data.user);if(!ready)return;
    currentUser=await loadIdentityWithPending(ready);const roles=availableRoles(currentUser);
    form.reset();
    if(currentUser.identityPending||!roles.length){currentRole=null;localStorage.removeItem(K.sessionRole);regPeopleShowOnboarding();return;}
    await loadSupabaseStructure();currentRole=roles.length===1?roles[0]:null;
    if(currentRole){localStorage.setItem(K.sessionRole,currentRole);showApp();await restoreNavigationSnapshot();}
    else{localStorage.removeItem(K.sessionRole);showRoleChooser()}
  }catch(err){console.error('Login Supabase',err);const msg=String(err?.message||err||'');
    if(/email.*not.*confirm|not.*confirmed|confirm.*email|REG_PEOPLE_EMAIL_NOT_VERIFIED/i.test(msg)){
      setConfirmationContext(email,'Confirma tu correo para acceder y completar tu identidad.');showAppMessage('Tu cuenta todavía no tiene un correo verificado.');
    }else if(/failed to fetch|networkerror|load failed|network request failed/i.test(msg)){
      authDiag('REG_PEOPLE_LOGIN_NETWORK_FAILURE',{host:(()=>{try{return new URL(SUPABASE_URL).hostname}catch{return 'supabase'}})(),online:navigator.onLine,error_type:err?.name||'network'});
      $('#openAuthDiagnostic')?.classList.remove('hidden');
      showAppMessage('No se pudo conectar con Supabase Auth. Comprueba la red, bloqueos del navegador y la disponibilidad del servicio. No significa que la contraseña sea incorrecta. Puedes abrir el Diagnóstico de sesión para investigar.');
    }else showAppMessage(msg==='Invalid login credentials'?'Correo o contraseña incorrectos.':`No se pudo iniciar sesión: ${msg}`);
  }finally{submit.disabled=false;submit.textContent='Entrar';}
};
$('#familySignupForm').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget;if(!sb){showAppMessage('No se ha podido cargar Supabase.');return;}
  const fd=new FormData(form),email=String(fd.get('email')||'').trim().toLowerCase(),emailConfirm=String(fd.get('emailConfirm')||'').trim().toLowerCase(),
    password=String(fd.get('password')||''),password2=String(fd.get('password2')||''),signupBirth=String(fd.get('signupBirth')||'');
  const ageError=regPeoplePublicSignupBirthError(signupBirth);if(ageError){showAppMessage(ageError);return;}
  const emailError=validateRepeatedEmail(email,emailConfirm,{required:true});if(emailError){showAppMessage(emailError);return;}
  if(password!==password2||password.length<8){showAppMessage('La contraseña debe tener al menos 8 caracteres y coincidir con su confirmación.');return;}
  if(fd.get('termsAccepted')!=='on'||form.elements.termsAccepted.dataset.acceptedVersion!==REG_PEOPLE_LEGAL_VERSION){showAppMessage('Abre las condiciones legales, desplázate hasta el final y acepta antes de registrarte.');return;}
  const submit=form.querySelector('button[type="submit"]');submit.disabled=true;
  try{
    const {data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:AUTH_REDIRECT_URL,data:{club_legal_version:REG_PEOPLE_LEGAL_VERSION,club_legal_accepted_at:new Date().toISOString(),club_signup_birth_date:signupBirth,club_signup_adult_declared:true}}});
    if(error)throw error;
    // Fail closed on a project with Confirm Email disabled: account creation must
    // never turn into instant access to an allegedly verified address.
    if(data?.session){await tracedSignOut('reg_people_email_confirmation_required',{scope:'local'});throw new Error('El club debe habilitar Confirm Email antes de registrar nuevas cuentas. No se ha provisionado identidad ni rol.');}
    form.reset();showAuth('login');const input=$('#loginForm')?.elements?.email;if(input)input.value=email;
    setConfirmationContext(email,'Si el correo está disponible, recibirás un mensaje de verificación. Confirma la dirección e inicia sesión para completar tu identidad.');
    showAppMessage('Comprueba tu correo y sigue el enlace de verificación.');
  }catch(err){showAppMessage(`No se pudo completar el registro: ${err.message||err}`)}finally{submit.disabled=false;submit.textContent='Crear cuenta';}
};
$('#forgotPasswordButton').onclick=requestPasswordRecovery;
$('#resendConfirmationButton').onclick=async()=>{
  if(!sb){showAppMessage('No se ha podido cargar Supabase. Comprueba tu conexión.');return}
  const button=$('#resendConfirmationButton');
  const loginEmail=$('#loginForm')?.elements?.email;
  const email=String(loginEmail?.value||'').trim().toLowerCase();
  if(!email){showAppMessage('Introduce primero el correo electrónico de la cuenta que quieres confirmar.');loginEmail?.focus();return}
  if(loginEmail&&!loginEmail.value)loginEmail.value=email;
  const originalText=button?.textContent||'Reenviar correo de confirmación';
  if(button){button.disabled=true;button.textContent='Enviando…'}
  try{
    const {error}=await sb.auth.resend({type:'signup',email,options:{emailRedirectTo:AUTH_REDIRECT_URL}});
    if(error)throw error;
    showAppMessage(`Confirmación de alta reenviada a ${email}. Usa únicamente el enlace del mensaje más reciente.`);
  }catch(err){
    console.error('Reenvío confirmación Supabase',err);
    const msg=String(err?.message||err||'');
    if(/rate limit|security purposes|seconds/i.test(msg)){
      showAppMessage('Supabase limita temporalmente los reenvíos por seguridad. Espera unos segundos y vuelve a intentarlo.');
    }else{
      showAppMessage(`No se ha podido reenviar la confirmación de alta: ${msg}`);
    }
  }finally{
    if(button){button.disabled=false;button.textContent=originalText}
  }
};

function authRedirectType(){
  const url=new URL(window.location.href),search=new URLSearchParams(url.search),hash=new URLSearchParams((url.hash||'').replace(/^#/,''));
  return String(search.get('type')||hash.get('type')||'').toLowerCase();
}
function clearAuthCallbackUrl(){
  const url=new URL(window.location.href);['code','type','token','token_hash','error','error_code','error_description'].forEach(k=>url.searchParams.delete(k));url.hash='';history.replaceState({},document.title,url.toString());
}
async function requestPasswordRecovery(){
  if(!sb){showAppMessage('No se ha podido cargar Supabase. Comprueba tu conexión.');return}
  const email=String($('#loginForm')?.elements?.email?.value||'').trim().toLowerCase();
  if(!email){showAppMessage('Introduce primero tu correo electrónico.');$('#loginForm')?.elements?.email?.focus();return}
  const b=$('#forgotPasswordButton'),txt=b?.textContent||'¿Has olvidado tu contraseña?';if(b){b.disabled=true;b.textContent='Enviando…'}
  try{const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:AUTH_REDIRECT_URL});if(error)throw error;showAppMessage(`Te hemos enviado un enlace de recuperación a ${email}. Usa el mensaje más reciente.`)}catch(err){const msg=String(err?.message||err||'');showAppMessage(/rate limit|security purposes|seconds/i.test(msg)?'Supabase limita temporalmente los envíos por seguridad. Espera unos segundos y vuelve a intentarlo.':`No se ha podido enviar el correo de recuperación: ${msg}`)}finally{if(b){b.disabled=false;b.textContent=txt}}
}
async function handlePasswordRecovery(){
  if(authRedirectType()!=='recovery')return false;
  const dialog=$('#passwordRecoveryModal'),form=$('#passwordRecoveryForm');if(!dialog||!form)return false;
  try{const {data,error}=await sb.auth.getSession();if(error)throw error;if(!data.session)throw new Error('La sesión de recuperación no está disponible o ha caducado.');
    showAuth('login');form.reset();
    return await new Promise(resolve=>{
      $('#recoveryCancel').onclick=async()=>{await tracedSignOut('password_recovery_cancel');dialog.close();clearAuthCallbackUrl();resolve(true)};
      form.onsubmit=async e=>{e.preventDefault();const fd=new FormData(form),p=String(fd.get('password')||''),p2=String(fd.get('password2')||''),btn=form.querySelector('button[type="submit"]');if(p!==p2){showAppMessage('Las contraseñas no coinciden.');return}if(p.length<8){showAppMessage('La contraseña debe tener al menos 8 caracteres.');return}btn.disabled=true;btn.textContent='Guardando…';try{const {error}=await sb.auth.updateUser({password:p});if(error)throw error;await tracedSignOut('password_recovery_completed');dialog.close();clearAuthCallbackUrl();showAuth('login');showAppMessage('Contraseña actualizada correctamente. Ya puedes iniciar sesión con la nueva contraseña.');resolve(true)}catch(err){showAppMessage(`No se ha podido actualizar la contraseña: ${err.message||err}`)}finally{btn.disabled=false;btn.textContent='Guardar nueva contraseña'}};
      dialog.showModal();
    });
  }catch(err){clearAuthCallbackUrl();showAuth('login');showAppMessage(`No se ha podido abrir la recuperación de contraseña: ${err.message||err}`);return true}
}

function showAuthRedirectError(){
  const url=new URL(window.location.href);
  const params=new URLSearchParams(url.search);
  const hashParams=new URLSearchParams((url.hash||'').replace(/^#/,''));
  const code=params.get('error_code')||hashParams.get('error_code');
  const description=params.get('error_description')||hashParams.get('error_description');
  if(!code&&!description)return;
  const expired=code==='otp_expired'||/expired|invalid/i.test(description||'');
  setTimeout(()=>showAppMessage(expired?'El enlace no es válido o ha caducado. Si era un alta propia, solicita una nueva confirmación; si era una recuperación de contraseña, vuelve a pedir un enlace de recuperación.':`No se ha podido completar la confirmación: ${description||code}`),0);
  ['error','error_code','error_description'].forEach(k=>url.searchParams.delete(k));
  if(url.hash)url.hash='';
  history.replaceState({},document.title,url.toString());
}
showAuthRedirectError();

mountAccountProfileModal();
$('#logoutButton').onclick=async()=>{localStorage.removeItem(K.sessionRole);resetSensitiveContextForIdentityChange();currentUser=null;currentRole=null;if(sb)await tracedSignOut('manual_logout',{scope:'local'});clearAppSessionPolicy();showAuth('login')};$('#roleSwitchButton').onclick=()=>showRoleChooser(true);$('#closeRoleChooser').onclick=()=>$('#roleChooserModal').close();if($('#clubProfileButton'))$('#clubProfileButton').onclick=openAccountProfile;if($('#closeAccountProfileModal'))$('#closeAccountProfileModal').onclick=()=>$('#accountProfileModal').close();if($('#saveAccountPhone'))$('#saveAccountPhone').onclick=async()=>{const input=$('#accountPhone'),feedback=$('#accountPhoneFeedback'),b=$('#saveAccountPhone'),phone=String(input?.value||'').trim();b.disabled=true;b.textContent='Guardando…';try{const {error}=await sb.from('personas').update({telefono:phone||null}).eq('id',currentUser.personId);if(error)throw error;const {data:authData,error:authError}=await sb.auth.getUser();if(authError)throw authError;currentUser=await loadSupabaseIdentity(authData.user);if(input)input.value=currentUser.phone||'';feedback.textContent='Teléfono actualizado.';feedback.className='success-box';feedback.hidden=false;if(['family','player'].includes(currentRole))await renderRemoteFamily({silent:true,refresh:true})}catch(err){feedback.textContent=`No se ha podido actualizar el teléfono: ${err.message||err}`;feedback.className='warning-box';feedback.hidden=false}finally{b.disabled=false;b.textContent='Guardar teléfono'}};if($('#changeAccountEmail'))$('#changeAccountEmail').onclick=async()=>{const input=$('#accountEmail'),confirmInput=$('#accountEmailConfirm'),feedback=$('#accountEmailFeedback'),b=$('#changeAccountEmail'),email=String(input?.value||'').trim().toLowerCase(),emailConfirm=String(confirmInput?.value||'').trim().toLowerCase();const emailError=validateRepeatedEmail(email,emailConfirm,{required:true});if(emailError){feedback.textContent=emailError;feedback.className='warning-box';feedback.hidden=false;return}b.disabled=true;b.textContent='Cambiando…';try{const data=await invokeAccessManager({action:'change_person_email',persona_id:currentUser.personId,new_email:email});if(!data.pending_email_confirmation){currentUser.email=data.email;$('#accountProfileMeta').textContent=currentUser.email;if(confirmInput)confirmInput.value=data.email;}feedback.textContent=data.pending_email_confirmation?'Hemos solicitado el cambio. Confirma la nueva dirección desde el correo que recibirás; hasta entonces mantendrás la actual.':'Correo actualizado.';feedback.className='success-box';feedback.hidden=false}catch(err){feedback.textContent=`No se ha podido cambiar el correo: ${err.message||err}`;feedback.className='warning-box';feedback.hidden=false}finally{b.disabled=false;b.textContent='Cambiar correo'}};if($('#closeTemporaryAccessModal'))$('#closeTemporaryAccessModal').onclick=()=>$('#temporaryAccessModal').close();if($('#acceptTemporaryAccess'))$('#acceptTemporaryAccess').onclick=()=>$('#temporaryAccessModal').close();if($('#copyTemporaryPassword'))$('#copyTemporaryPassword').onclick=async()=>{const v=$('#temporaryAccessPassword').value;try{await navigator.clipboard.writeText(v);$('#copyTemporaryPassword').textContent='Copiada';setTimeout(()=>$('#copyTemporaryPassword').textContent='Copiar',1200)}catch{showAppMessage('No se ha podido copiar automáticamente. Selecciona la contraseña manualmente.')}};if($('#accountPasswordForm'))$('#accountPasswordForm').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,fd=new FormData(f),p=String(fd.get('password')||''),p2=String(fd.get('password2')||''),b=f.querySelector('button[type="submit"]');if(p!==p2){showAppMessage('Las contraseñas no coinciden.');return}if(p.length<8){showAppMessage('La contraseña debe tener al menos 8 caracteres.');return}b.disabled=true;b.textContent='Actualizando…';try{await changeOwnPassword(p);f.reset();$('#accountProfileModal').close();showAppMessage('Contraseña actualizada correctamente.')}catch(err){showAppMessage(`No se ha podido cambiar la contraseña: ${err.message||err}`)}finally{b.disabled=false;b.textContent='Cambiar contraseña'}};

function refreshCalculatedCategory(form){const birth=form?.elements?.birth?.value||'',cat=(currentUser?.source==='supabase'&&dbStructureLoaded)?dbCategoryForBirth(birth):categoryForBirth(birth,currentSeasonId),out=form?.querySelector?.('[data-category-calculated]');if(out)out.value=cat?cat.name:'Fuera de categorías configuradas'}
$('#familySignupForm')?.elements?.birth?.addEventListener('change',()=>refreshCalculatedCategory($('#familySignupForm')));
$('#playerForm')?.elements?.birth?.addEventListener('change',()=>refreshCalculatedCategory($('#playerForm')));
if($('#playerForm')?.elements?.birth)$('#playerForm').elements.birth.addEventListener('change',()=>{refreshCalculatedCategory($('#playerForm'));syncPlayerEmailRequirement()});
$('#addPlayerButton').onclick=openPlayerForNew;$('#playerForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;if(currentUser?.source==='supabase'&&currentRole==='family'&&editingPlayerId){const fd=new FormData(form),birth=String(fd.get('birth')||''),age=ageOn(birth),docNumber=normDni(fd.get('dni')||''),docType=String(fd.get('childDocumentType')||''),newEmail=String(fd.get('playerEmail')||'').trim().toLowerCase(),newEmailConfirm=String(fd.get('playerEmailConfirm')||'').trim().toLowerCase(),newPlayerPhone=String(fd.get('playerPhone')||'').trim(),player=remoteFamilyPlayers.find(x=>x.id===editingPlayerId);if(playerEmailIsRequired(birth,player?.personId||'')&&!newEmail){showAppMessage('Este jugador necesita un correo propio antes de continuar.');return}const emailError=validateRepeatedEmail(newEmail,newEmailConfirm,{required:!!newEmail||playerEmailIsRequired(birth,player?.personId||'')});if(emailError){showAppMessage(emailError);return}if(age!==null&&age>=14&&age<18&&(!docNumber||!['dni','nie'].includes(docType))){showAppMessage('A partir de los 14 años es obligatorio informar el DNI o NIE propio del jugador.');return}const childIdentityError=validateSpanishIdentity(docType,docNumber,{required:age!==null&&age>=14&&age<18});if(childIdentityError){showAppMessage(childIdentityError);return}const submit=$('#savePlayer');if(submit){submit.disabled=true;submit.textContent='Guardando…'}try{const correctionMode=editingFromCorrection;const federativeLocked=['datos_validados','documentacion_validada','lista_para_federar','ficha_tramitada'].includes(player?.inscription?.estado)&&!correctionMode;if(!federativeLocked){const rpc=correctionMode?'responder_correcciones_menor':'actualizar_menor_representado';const {error}=await sb.rpc(rpc,{p_jugador_id:editingPlayerId,p_nombre:String(fd.get('name')||'').trim(),p_primer_apellido:String(fd.get('surname1')||'').trim(),p_segundo_apellido:String(fd.get('surname2')||'').trim()||null,p_fecha_nacimiento:birth,p_tipo_documento:docNumber?docType:null,p_numero_documento:docNumber||null,p_email_jugador:newEmail||null});if(error)throw error;}const phoneChanged=newPlayerPhone!==String(player?.playerPhone||'').trim();if(phoneChanged){const {error:phoneError}=await sb.rpc('actualizar_contacto_menor_representado',{p_jugador_id:editingPlayerId,p_telefono:newPlayerPhone||null});if(phoneError)throw phoneError;}if(player?.personId&&newEmail&&newEmail!==String(player.playerEmail||'').trim().toLowerCase())await invokeAccessManager({action:'change_person_email',persona_id:player.personId,new_email:newEmail});const wasCorrection=editingFromCorrection;editingPlayerId=null;editingFromCorrection=false;form.reset();$('#playerModal').close();await renderRemoteFamily();showAppMessage(wasCorrection?'Correcciones enviadas al club para revisión.':federativeLocked?'Datos de contacto actualizados. La validación de la ficha se mantiene.':'Datos actualizados. La ficha vuelve a quedar pendiente de revisión por el club.')}catch(err){console.error('Edición menor Supabase',err);showAppMessage(`No se han podido guardar los cambios: ${err.message||err}`)}finally{if(submit){submit.disabled=false;submit.textContent='Guardar jugador'}}return;}if(currentUser?.source==='supabase'&&currentRole==='family'&&!editingPlayerId){const fd=new FormData(form),birth=String(fd.get('birth')||''),age=ageOn(birth),newEmail=String(fd.get('playerEmail')||'').trim().toLowerCase(),newEmailConfirm=String(fd.get('playerEmailConfirm')||'').trim().toLowerCase(),docNumber=normDni(fd.get('dni')||''),docType=String(fd.get('childDocumentType')||'');if(age===null||age>=18){showAppMessage('Este formulario es para menores de 18 años. Un adulto debe crear su propia cuenta de Jugador.');return}if(age>=16&&!newEmail){showAppMessage('A partir de los 16 años es obligatorio informar un correo propio del jugador.');return}const emailError=validateRepeatedEmail(newEmail,newEmailConfirm,{required:!!newEmail||age>=16});if(emailError){showAppMessage(emailError);return}if(age>=14&&(!docNumber||!['dni','nie'].includes(docType))){showAppMessage('A partir de los 14 años es obligatorio informar el DNI o NIE propio del jugador.');return}const childIdentityError=validateSpanishIdentity(docType,docNumber,{required:age>=14});if(childIdentityError){showAppMessage(childIdentityError);return}if(!currentUser.documentNumber){showAppMessage('Tu perfil de Tutor no tiene DNI/NIE registrado. Contacta con el club antes de continuar.');return}const submit=$('#savePlayer');if(submit){submit.disabled=true;submit.textContent='Guardando…'}try{const {error}=await sb.rpc('registrar_menor',{p_nombre:String(fd.get('name')||'').trim(),p_primer_apellido:String(fd.get('surname1')||'').trim(),p_segundo_apellido:String(fd.get('surname2')||'').trim()||null,p_fecha_nacimiento:birth,p_tipo_documento:docNumber?docType:null,p_numero_documento:docNumber||null,p_email_jugador:newEmail||null});if(error)throw error;form.reset();$('#playerModal').close();await renderRemoteFamily();showAppMessage('Jugador registrado correctamente. La inscripción ha quedado pendiente de revisión por el club.')}catch(err){console.error('Alta menor Supabase',err);showAppMessage(`No se ha podido registrar al jugador: ${err.message||err}`)}finally{if(submit){submit.disabled=false;submit.textContent='Guardar jugador'}}return;}if(currentRole==='player'&&!editingPlayerId)return;const fd=new FormData(e.currentTarget),full=[fd.get('name'),fd.get('surname1'),fd.get('surname2')].filter(Boolean).join(' '),birth=fd.get('birth'),cat=categoryForBirth(birth,currentSeasonId),childDni=normDni(fd.get('dni')||'');if(!cat){showAppMessage('La fecha de nacimiento no corresponde a una categoría configurada para la temporada activa.');return}let guardianPerson=null,guardianDni='';if(currentRole==='family'){guardianPerson=personForUser(currentUser.id);guardianDni=normDni(fd.get('guardianDni')||guardianPerson?.dni||'');if(!guardianDni){showAppMessage('El DNI/NIE del tutor es obligatorio.');return}const owner=personWithOwnDni(guardianDni,guardianPerson?.id||'');if(owner){showAppMessage(`El DNI/NIE ${guardianDni} ya pertenece a otra persona registrada. El club debe revisar la identidad antes de continuar.`);return}if(guardianPerson&&!guardianPerson.dni){guardianPerson.dni=guardianDni;writeJSON(K.persons,persons)}}const dupPlayer=duplicatePlayerMatch(full,birth,childDni,editingPlayerId||'');if(dupPlayer){showAppMessage(`Posible duplicado: ya existe ${dupPlayer.name} con el mismo DNI/NIE propio o con el mismo nombre y fecha de nacimiento. El DNI del tutor no se usa para deduplicar jugadores.`);return}if(editingPlayerId){const p=players.find(x=>x.id===editingPlayerId);if(!p)return;p.name=full;p.birth=birth||'';p.dni=childDni;p.data=true;const pp=personForPlayer(p.id);if(pp)pp.dni=childDni;const i=inscriptionFor(p.id);if(i){const old=i.workflow;i.categoryId=cat?.id||i.categoryId;i.workflow='review';i.federation='Modificado por usuario · pendiente de revisión';i.status='pending';i.familyActionRequired=false;i.returnMessage='';if(childDni){i.identityDocumentSource='player';i.identityDocumentPersonId=p.personId;i.identityDocumentSnapshot=childDni}else if(currentRole==='family'&&guardianPerson){i.identityDocumentSource='guardian';i.identityDocumentPersonId=guardianPerson.id;i.identityDocumentSnapshot=guardianDni}addStatusHistory(i.id,p.id,old,'review','Datos modificados por usuario')}recordAudit('Datos del jugador modificados',p.id,childDni?'Documento propio informado':'Sin DNI propio · utiliza documento del tutor');savePlayers();saveInscriptions();writeJSON(K.persons,persons)}else{const person={id:uid('person'),name:full,email:'',dni:childDni,createdAt:isoToday(),mergedFrom:[]};persons.push(person);const pid=uid('p'),iid=uid('i');players.push({id:pid,personId:person.id,name:full,birth:birth||'',dni:childDni,data:true,active:true});inscriptions.push({id:iid,playerId:pid,seasonId:currentSeasonId,categoryId:cat?.id||'cat-pb',docs:'Pendiente de documentos',workflow:'review',federation:'Pendiente de revisión',status:'pending',familyActionRequired:false,returnMessage:'',createdAt:isoToday(),identityDocumentSource:childDni?'player':'guardian',identityDocumentPersonId:childDni?person.id:guardianPerson?.id||'',identityDocumentSnapshot:childDni||guardianDni});representations.push({id:uid('r'),playerId:pid,userId:currentUser.id,type:'guardian',startDate:isoToday(),endDate:'',reason:'Inscripción inicial',legalException:false});addStatusHistory(iid,pid,'','review','Inscripción creada por familia');recordAudit('Alta de jugador',pid,childDni?'Con DNI/NIE propio':'Sin DNI propio · documento del tutor reutilizado');savePlayers();saveInscriptions();saveReps();writeJSON(K.persons,persons)}renderFamily();e.currentTarget.reset();editingPlayerId=null;$('#playerModal').close()};$$('#playerForm [value="cancel"]').forEach(b=>b.onclick=()=>{$('#playerForm').reset();editingPlayerId=null;editingFromCorrection=false;$('#playerCorrectionContext')?.classList.add('hidden');$('#playerModal').close()});

const sponsorForm=$('#sponsorForm');if(sponsorForm){sponsorForm.onsubmit=async e=>{e.preventDefault();const submit=sponsorForm.querySelector('[type="submit"]');if(submit)submit.disabled=true;try{await saveSponsor(sponsorForm)}catch(err){console.error('Guardar patrocinador',err);showAppMessage(`No se ha podido guardar el patrocinador: ${err.message||err}`)}finally{if(submit)submit.disabled=false}};sponsorForm.elements.logo_file?.addEventListener('change',updateSponsorPreview);sponsorForm.elements.nombre?.addEventListener('input',updateSponsorPreview)}
if($('#openSponsorModal'))$('#openSponsorModal').onclick=()=>openSponsorEditor();if($('#closeSponsorModal'))$('#closeSponsorModal').onclick=()=>$('#sponsorModal').close();if($('#cancelSponsor'))$('#cancelSponsor').onclick=()=>$('#sponsorModal').close();

// UX-MODAL-01: compose coach detail over canonical ModalUI without rebuilding domain nodes.
function mountCanonicalCoachDetail(){
  const dialog=$('#coachModal');
  if(!dialog||dialog.classList.contains('modal-ui-shell'))return;
  const form=dialog.querySelector('#coachForm');
  const tabs=form?.querySelector('#coachAdminTabs');
  const head=form?.querySelector('.modal-head');
  const actions=form?.querySelector('.modal-actions');
  if(!form||!tabs||!head||!actions)return;
  const title=head.querySelector('#coachModalTitle');
  const selector=form.querySelector('#coachPersonSelectorWrap');
  // Preserve the existing form, IDs, fields, panels and registered event handlers.
  head.remove();tabs.remove();actions.remove();
  const oldCancel=actions.querySelector('#cancelCoach');
  const oldSubmit=actions.querySelector('button[type="submit"]');
  ModalUI.mount(dialog,{size:'wide',eyebrow:'Cuerpo técnico',title:'Entrenador',
    subtitle:'El entrenador siempre parte de una Persona existente. Sus otros roles y su usuario se conservan.',
    closeId:'closeCoachModal',actions:[{id:'cancelCoach',label:'Cancelar'},{id:'saveCoachModalAction',label:'Guardar entrenador',primary:true}]});
  const identity=dialog.querySelector('.app-modal__identity');
  identity.querySelector('h2').id='coachModalTitle';
  tabs.classList.add('app-modal__tabs');
  dialog.querySelector('.app-modal__head').after(tabs);
  dialog.querySelector('.app-modal__body').append(form);
  // The footer belongs to ModalUI; submit stays on the original form.
  dialog.querySelector('#saveCoachModalAction')?.addEventListener('click',()=>{
    if(form.dataset.modalBusy==='1')return;
    form.requestSubmit();
  });
  oldCancel?.remove();oldSubmit?.remove();
  // Preserve existing create/edit tab visibility and server refresh logic.
  tabs.querySelectorAll('[data-coach-tab]').forEach(button=>{
    button.setAttribute('aria-controls',`coach-panel-${button.dataset.coachTab}`);
  });
  form.querySelectorAll('[data-coach-panel]').forEach(panel=>{panel.id=`coach-panel-${panel.dataset.coachPanel}`;});
}
mountCanonicalCoachDetail();
// UX-MODAL-04B: Person remains mounted underneath Coach; native dialog top-layer
// restores the original Person view automatically, without fetching or repainting.
$('#coachModal')?.addEventListener('close',()=>{coachReturnToPerson=null;});
// UX-MODAL-03: canonical Person administration shell; preserve existing domain nodes.
function mountCanonicalPersonAdmin(){
  const dialog=$('#personAdminModal');
  if(!dialog||dialog.classList.contains('modal-ui-shell'))return;
  const source=dialog.querySelector('.person-admin-detail');
  const head=source?.querySelector('.modal-head');
  const tabs=source?.querySelector('#personAdminTabs');
  if(!source||!head||!tabs)return;
  const title=head.querySelector('#personAdminName');
  const meta=head.querySelector('#personAdminMeta');
  // Move the original tab nodes and panels, preserving IDs and event wiring.
  head.remove();tabs.remove();
  ModalUI.mount(dialog,{size:'wide',eyebrow:'Administración de persona',title:'Persona',
    closeId:'closePersonAdminModal',actions:[{id:'closePersonAdminAction',label:'Cerrar'}]});
  const identity=dialog.querySelector('.app-modal__identity');
  identity.querySelector('h2').id='personAdminName';
  identity.append(meta);
  tabs.classList.add('app-modal__tabs');
  dialog.querySelector('.app-modal__head').after(tabs);
  const body=dialog.querySelector('.app-modal__body');
  while(source.firstChild)body.append(source.firstChild);
  source.remove();
  dialog.querySelector('#closePersonAdminAction')?.addEventListener('click',()=>ModalUI.close(dialog));
}
mountCanonicalPersonAdmin();
// V96.6.30: migrate the complete player detail without recreating its domain controls.
function mountCanonicalPlayerDetail(){
  const dialog=$('#adminPlayerModal');
  if(!dialog||dialog.classList.contains('modal-ui-shell'))return;
  const legacy=dialog.querySelector('.player-tabbed-detail');
  const tabs=legacy?.querySelector('#adminPlayerTabs');
  if(!legacy||!tabs)return;
  const source=legacy.querySelector('#adminPlayerSource');
  const panels=[...legacy.querySelectorAll('[data-player-panel]')];
  // Detach original nodes to retain all IDs, forms and domain semantics.
  tabs.remove();source?.remove();panels.forEach(panel=>panel.remove());
  ModalUI.mount(dialog,{size:'wide',eyebrow:'Ficha del club',title:'Jugador',
    actions:[{id:'closeAdminModalAction',label:'Cerrar'}],closeId:'closeAdminModal'});
  const identity=dialog.querySelector('.app-modal__identity');
  identity.querySelector('h2').id='adminPlayerName';
  const category=document.createElement('div');category.className='meta';category.id='adminPlayerCategory';identity.append(category);
  tabs.classList.add('app-modal__tabs');
  tabs.querySelectorAll('[data-player-tab]').forEach(button=>{button.setAttribute('aria-controls',`player-panel-${button.dataset.playerTab}`);});
  panels.forEach(panel=>{panel.id=`player-panel-${panel.dataset.playerPanel}`;});
  dialog.querySelector('.app-modal__head').after(tabs);
  const body=dialog.querySelector('.app-modal__body');
  if(source)body.append(source);
  panels.forEach(panel=>body.append(panel));
  dialog.querySelector('#closeAdminModalAction')?.addEventListener('click',()=>ModalUI.close(dialog));
  dialog.addEventListener('close',()=>{selectedRemotePlayerId=null;selectedPlayerId=null;});
}
mountCanonicalPlayerDetail();
// FCH-4/I4: optional advanced list, not a second permissions or data path.
$$('#clubView [data-fch4-mode]').forEach(button=>button.addEventListener('click',()=>{
  setFch4ViewMode(button.dataset.fch4Mode,{moveFocus:true});
}));
setFch4ViewMode('control');
$('#fch4ControlBoard')?.addEventListener('change',event=>{
  const select=event.target.closest('select[data-ops-assign-select]');
  if(!select||!event.currentTarget.contains(select))return;
  const row=select.closest('[data-ops-assign-player]');
  const button=row?.querySelector('[data-ops-assign-save]');
  if(button)button.disabled=!select.value||fch4AssignmentBusy.has(row.dataset.opsAssignPlayer);
});
$('#fch4ControlBoard')?.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button||!event.currentTarget.contains(button))return;
  if(button.hasAttribute('data-ops-assign-open')){
    void openFch4AssignmentDetail(button.dataset.opsAssignOpen);return;
  }
  if(button.hasAttribute('data-ops-assign-save')){
    const row=button.closest('[data-ops-assign-player]');
    const teamId=row?.querySelector('[data-ops-assign-select]')?.value||'';
    if(row&&teamId){button.disabled=true;
      void saveFch4CategoryAssignment(row.dataset.opsAssignPlayer,teamId).finally(()=>{
        if(button.isConnected)button.disabled=!can('players.manage')||
          fichasHistoricalSeason()||row.querySelector('[data-ops-assign-select]')?.value!==teamId;
      });
    }
    return;
  }
  if(button.hasAttribute('data-ops-task')){
    if(fch4VisibleTasks.some(t=>t.key===button.dataset.opsTask)){
      fch4FocusedTaskKey=button.dataset.opsTask;
      renderFch4Workbench();
      if(window.matchMedia?.('(max-width:900px)').matches){
        const detail=$('#fch4ControlBoard .ops-task-detail');
        detail?.scrollIntoView({block:'nearest',behavior:'auto'});
      }
    }
    return;
  }
  if(button.hasAttribute('data-ops-task-step')){
    const groups=opsWorkGroups(fch4VisibleTasks);
    const current=groups.findIndex(group=>group.items.some(t=>t.key===fch4FocusedTaskKey));
    const next=current+Number(button.dataset.opsTaskStep);
    if(next>=0&&next<groups.length){
      fch4FocusedTaskKey=groups[next].items[0].key;renderFch4Workbench();
    }
    return;
  }
  if(button.hasAttribute('data-ops-open-task')){void openFch4OperationalTask(button.dataset.opsOpenTask);return;}
  if(button.hasAttribute('data-ops-clear'))applyFichasBoardFilter('clear');
  else if(button.hasAttribute('data-ops-owner'))applyFichasBoardFilter('owner',{owner:button.dataset.opsOwner});
  else if(button.hasAttribute('data-ops-team')&&button.hasAttribute('data-ops-stage'))applyFichasBoardFilter('cell',{team:button.dataset.opsTeam,stage:button.dataset.opsStage});
  else if(button.hasAttribute('data-ops-team'))applyFichasBoardFilter('team',{team:button.dataset.opsTeam});
  else if(button.hasAttribute('data-ops-stage'))applyFichasBoardFilter('stage',{stage:button.dataset.opsStage});
});
$('#searchInput').oninput=()=>{resetListPage('club');renderClub()};['statusFilter','clubCategoryFilter','clubTeamFilter','clubPaymentFilter','clubMedicalFilter','clubActiveFilter','clubPendingActorFilter'].forEach(id=>$('#'+id).onchange=()=>{resetListPage('club');renderClub()});$$('[data-club-quick]').forEach(el=>{const go=()=>{const v=el.dataset.clubQuick;clubQuickFilter=(clubQuickFilter===v&&v!=='all')?'all':v;resetListPage('club');renderClub()};el.onclick=go;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}});$('#teamAssignValidationShortcut')?.addEventListener('click',()=>{
  setAdminPlayerTab('summary');
  $('#playerWorkflowSection')?.scrollIntoView({block:'center',behavior:'smooth'});
});$('#saveTeamAssignment').onclick=()=>currentUser?.source==='supabase'?saveRemoteTeamAssignment():saveTeamAssignment();$('#advanceStatus').onclick=()=>currentUser?.source==='supabase'?advanceRemoteSelected():advanceSelected();$('#saveWorkflow').onclick=()=>currentUser?.source==='supabase'?setRemoteWorkflowSelected():setWorkflowSelected();$('#returnToFamily').onclick=()=>currentUser?.source==='supabase'?returnRemoteSelected():returnSelected();$('#closeAdminModal').onclick=()=>$('#adminPlayerModal').close();$('#adminPlayerModal').addEventListener('close',()=>{fichasDetailSerial++;fichasDetail=null;fichasDetailStale=false;});$('#changeTutorButton').onclick=openChangeTutor;$('#selfRepresentationButton').onclick=openSelfRepresentation;
function scrollActiveListToStart(view){
  const map={clubView:'clubPaginationTop',medicalView:'medicalPaginationTop',coachesView:'coachesPaginationTop',personsView:'personsPaginationTop'};
  const id=map[view];if(!id)return;requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({behavior:'auto',block:'start'}));
}
$$('[data-team-config-tab]').forEach(b=>b.addEventListener('click',()=>setTeamConfigTab(b.dataset.teamConfigTab)));
$('#teamRffmForm')?.addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,status=$('#teamRffmValidationStatus'),saveButton=form.querySelector('button[type="submit"]');if(form.dataset.modalBusy==='1')return;const idle=saveButton?.textContent;ModalUI.setBusy(form,true);if(saveButton)saveButton.textContent='Guardando…';try{await saveRffmConfig(form);ModalUI.setStatus(status,{tone:'warning',title:'Configuración guardada · pendiente de verificar',message:'Verificando automáticamente la nueva configuración con RFFM…'});if(saveButton)saveButton.textContent='Verificando…';await verifyRffmConnection(editingTeamId,status);}catch(err){ModalUI.setStatus(status,{tone:'danger',title:'No se ha podido guardar',message:String(err.message||err)});}finally{ModalUI.setBusy(form,false);if(saveButton&&idle)saveButton.textContent=idle;ModalUI.setActionEnabled($('#consultTeamRffm'),rffmIntegrationFor(editingTeamId)?.ultima_validacion_ok===true,'Primero valida correctamente la conexión RFFM.');}});
$('#testTeamRffm')?.addEventListener('click',async()=>{const form=$('#teamRffmForm'),status=$('#teamRffmValidationStatus'),button=$('#testTeamRffm');if(!form||form.dataset.modalBusy==='1')return;const idle=button?.textContent;ModalUI.setBusy(form,true);if(button)button.textContent='Comprobando…';try{await saveRffmConfig(form,{test:true});await verifyRffmConnection(editingTeamId,status);}catch(err){ModalUI.setStatus(status,{tone:'danger',title:'No se ha podido guardar',message:String(err.message||err)});}finally{ModalUI.setBusy(form,false);if(button&&idle)button.textContent=idle;ModalUI.setActionEnabled($('#consultTeamRffm'),rffmIntegrationFor(editingTeamId)?.ultima_validacion_ok===true,'Primero valida correctamente la conexión RFFM.');}});
$('#consultTeamRffm')?.addEventListener('click',async()=>{if(!editingTeamId)return;const form=$('#teamRffmForm'),status=$('#teamRffmValidationStatus');if(form?.dataset.modalBusy==='1')return;ModalUI.setBusy(form,true,{label:'Consultando…'});try{const data=await invokeRffm({action:'team',team_id:editingTeamId,force:true});rffmResultsByTeam.set(editingTeamId,data);renderTeamRffmResult(editingTeamId);}catch(err){ModalUI.setStatus(status,{tone:'danger',title:err?.code==='TIMEOUT'?'Tiempo de espera agotado':'No se han podido consultar los resultados',message:String(err.message||err)});}finally{ModalUI.setBusy(form,false);ModalUI.setActionEnabled($('#consultTeamRffm'),rffmIntegrationFor(editingTeamId)?.ultima_validacion_ok===true,'Primero valida correctamente la conexión RFFM.');}});
function mountRffmResultsModal(){
  const dialog=$('#rffmResultsModal');if(!dialog)return;
  ModalUI.mount(dialog,{size:'wide',eyebrow:'Federación · RFFM',title:'Resultados del club',subtitle:'Equipos configurados de la temporada de contexto',body:'<div id="rffmResultsContent" class="rffm-content"></div>',actions:[{id:'rffmRefreshAll',label:'Actualizar todos'},{id:'rffmExportPdf',label:'Exportar PDF',primary:true}],closeId:'closeRffmResults',actionsClass:'rffm-results-actions'});
  const identity=dialog.querySelector('.app-modal__identity .meta');if(identity)identity.id='rffmStructureStatus';
}
mountRffmResultsModal();
$('#rostersRefresh')?.addEventListener('click',()=>{invalidateRosterRead();renderAssignedRosters()});
$('#structureUnassignedRefresh')?.addEventListener('click',()=>{invalidateRosterRead();renderStructureUnassigned()});
$('#historyPlayerSearch')?.addEventListener('input',()=>renderInactiveHistory());
$('#rffmResultsNavButton')?.addEventListener('click',openRffmResultsView);
$('#closeRffmResults')?.addEventListener('click',()=>ModalUI.close($('#rffmResultsModal')));
$('#rffmRefreshAll')?.addEventListener('click',loadAllRffm);
$('#rffmExportPdf')?.addEventListener('click',exportRffmPdf);
$$('[data-club-view]').forEach(b=>b.onclick=async()=>{if(!elementCapabilityAllowed(b)||(currentRole==='coach'&&b.dataset.clubView!=='rostersView'))return;const view=b.dataset.clubView;setView(view);try{if(view==='clubView')renderClub();else if(view==='medicalView')renderMedical();else if(view==='coachesView'){await loadAndRenderCoachesView();}else if(view==='structureView')renderStructure();else if(view==='rostersView')await renderAssignedRosters();else if(view==='historyView')await renderInactiveHistory();else if(view==='sponsorsView')await loadSponsorAdmin();else if(view==='usersView'){setView('personsView');await renderRemotePersons();}else if(view==='personsView'){if(currentUser?.source==='supabase'&&!dbPersons.length)await loadSupabasePersons();renderPersons();}}catch(err){console.error('Carga diferida de vista',view,err);if(view==='sponsorsView')showAppMessage('No se han podido cargar los patrocinadores.')}scrollActiveListToStart(view)});

function syncFamilyPlayerSidebarTitle(){
  const title=$('#familyPlayerSidebarTitle');
  if(title)title.textContent=currentRole==='player'?'Mi ficha':'Mis hijos';
}
function setFamilyMainTab(tab){
  syncFamilyPlayerSidebarTitle();
  $$('[data-family-tab]').forEach(x=>x.classList.toggle('active',x.dataset.familyTab===tab));
  const playersSec=$('#familyPlayersSection'),statusSec=$('#familyStatusSection'),hero=$('#familyHero');
  if(playersSec)playersSec.hidden=false;
  if(statusSec)statusSec.hidden=false;
  if(hero)hero.hidden=false;
  $('#familyHeroEyebrow').textContent=currentRole==='player'?'Área del jugador':'Área de familias';
  $('#familyHeroTitle').textContent=currentRole==='player'?'Gestiona tu ficha federativa':'Gestiona la ficha de tus hijos desde el móvil';
  $('#familyHeroText').textContent=currentRole==='player'?'Consulta tu inscripción, documentación y estado federativo.':'Completa datos, adjunta documentación y consulta el estado de cada inscripción.';
  const fpEyebrow=$('#familyPlayersSection .eyebrow');if(fpEyebrow){fpEyebrow.hidden=currentRole==='player';fpEyebrow.textContent='Mis jugadores';}
  if(tab==='players'&&playersSec){playersSec.scrollIntoView({behavior:'smooth'});return;}
  if(tab==='profile'){openAccountProfile();return;}
  window.scrollTo({top:0,behavior:'smooth'});
}
$$('[data-family-tab]').forEach(b=>b.onclick=()=>setFamilyMainTab(b.dataset.familyTab));

// V51: la delegación documental se registra al inicio del script.

$('#togglePlayerActive').onclick=async()=>{
  if(currentUser?.source==='supabase')return toggleRemotePlayerActive();
  if(currentRole!=='admin'&&currentRole!=='club')return;
  const p=players.find(x=>x.id===selectedPlayerId);if(!p)return;
  const next=p.active===false,reason=await showAppPrompt(`Indica el motivo de la ${next?'reactivación':'baja operativa'} de ${p.name} (12 a 500 caracteres).`,{eyebrow:'ESTADO OPERATIVO'});
  if(reason===null)return;
  const note=String(reason).trim();if(note.length<12||note.length>500){await showAppMessage('El motivo debe contener entre 12 y 500 caracteres.');return;}
  if(!await showAppConfirm({eyebrow:'ESTADO OPERATIVO',title:next?'Reactivar jugador':'Marcar como inactivo',message:`${p.name}\nMotivo: ${note}`,tone:next?'default':'warning',confirmLabel:next?'Reactivar':'Confirmar baja'}))return;
  if(players.find(x=>x.id===p.id)!==p||selectedPlayerId!==p.id)return;
  p.active=next;savePlayers();recordAudit(next?'Jugador reactivado':'Jugador marcado inactivo',p.id,note);
  openAdminPlayer(p.id);renderClub();renderMedical();
};
$('#changeTutorForm').onsubmit=e=>{e.preventDefault();if(currentUser?.source==='supabase')return submitRemoteChangeTutor(e.currentTarget);if(currentRole!=='admin')return;const fd=new FormData(e.currentTarget),p=players.find(x=>x.id===selectedPlayerId),newUser=users.find(u=>u.id===fd.get('tutorUserId'));if(!p||!newUser)return;const newTutorPerson=personForUser(newUser.id);if(!normDni(newTutorPerson?.dni||'')){showAppMessage('El tutor seleccionado no tiene DNI/NIE propio registrado. Completa su identidad antes de asignarlo como representante.');return}const legal=fd.get('legalException')==='on',a=ageOn(p.birth);if(a>=18&&!legal){showAppMessage('El jugador ya es mayor de edad. Solo puede mantenerse un tutor si se registra una excepción jurídica.');return}const old=activeRepresentation(p.id);if(old)old.endDate=isoToday();representations.push({id:uid('r'),playerId:p.id,userId:newUser.id,type:'guardian',startDate:isoToday(),endDate:'',reason:fd.get('reason'),legalException:legal});saveReps();recordAudit('Cambio de tutor',p.id,`${repUserName(old)} → ${newUser.name}. Motivo: ${fd.get('reason')}`);$('#changeTutorModal').close();openAdminPlayer(p.id);renderClub()};
$('#closeChangeTutorModal').onclick=$('#cancelChangeTutor').onclick=()=>{$('#changeTutorModal').close();remoteTutorChangePlayerId='';};$('#changeTutorModal').addEventListener('close',()=>{remoteTutorChangePlayerId='';remoteTutorChangeExpectedId=null;});
$('#selfRepresentationForm').onsubmit=e=>{e.preventDefault();if(currentUser?.source==='supabase')return;if(currentRole!=='admin')return;const fd=new FormData(e.currentTarget),p=players.find(x=>x.id===selectedPlayerId);if(!p)return;const email=String(fd.get('email')).toLowerCase();let pu=currentPlayerUser(p),byEmail=users.find(u=>u.email.toLowerCase()===email);const birthday=eighteenthBirthday(p),adult=ageOn(p.birth)>=18;if(!pu&&byEmail){byEmail=normalizeUser(byEmail);if(!hasRole(byEmail,'player'))byEmail.roles.push('player');byEmail.playerId=p.id;byEmail.pendingActivationDate=adult?'':birthday;pu=byEmail}else if(pu){pu=normalizeUser(pu);if(!hasRole(pu,'player'))pu.roles.push('player');pu.email=email;pu.playerId=p.id;pu.pendingActivationDate=adult?'':birthday}else{pu={id:uid('u-person'),personId:p.personId,name:p.name,email,phone:'',password:fd.get('password'),roles:['player'],active:true,playerId:p.id,pendingActivationDate:adult?'':birthday};users.push(pu)}if(fd.get('password'))pu.password=fd.get('password');if(adult){pu.active=true;pu.pendingActivationDate='';const old=activeRepresentation(p.id);if(old?.type==='guardian'&&!old.legalException)old.endDate=isoToday();if(!activeRepresentation(p.id)||activeRepresentation(p.id)?.type!=='self')representations.push({id:uid('r'),playerId:p.id,userId:pu.id,type:'self',startDate:isoToday(),endDate:'',reason:'Mayoría de edad',legalException:false})}saveUsers();saveReps();recordAudit(adult?'Autorrepresentación activada':'Cuenta de jugador preparada',p.id,pu.email);$('#selfRepresentationModal').close();openAdminPlayer(p.id);renderClub()};
$('#closeSelfRepresentationModal').onclick=$('#cancelSelfRepresentation').onclick=()=>$('#selfRepresentationModal').close();

$('#openEconomicModal')&&($('#openEconomicModal').onclick=openEconomicPlayer);$('#closeEconomicPlayerModal')&&($('#closeEconomicPlayerModal').onclick=closeEconomicPlayerAndReturn);$('#economicPlayerModal')&&($('#economicPlayerModal').oncancel=e=>{e.preventDefault();closeEconomicPlayerAndReturn()});$$('#adminPlayerTabs [data-player-tab]').forEach(b=>b.onclick=()=>setAdminPlayerTab(b.dataset.playerTab));$('#openMedicalFromPlayer').onclick=()=>{const id=selectedRemotePlayerId;if(!id)return;$('#adminPlayerModal').close();openRemoteMedical(id)};$('#saveClubberIds').onclick=saveClubberIds;$('#registerEconomicPayment').onclick=registerEconomicPayment;$('#validateClubberInstallments').onclick=()=>setClubberInstallments(true);$('#revokeClubberInstallments').onclick=()=>setClubberInstallments(false);$('#closeEconomicConfigModal').onclick=$('#cancelEconomicConfig').onclick=()=>$('#economicConfigModal').close();$('#economicConfigForm').onsubmit=e=>{e.preventDefault();saveEconomicConfig(e.currentTarget)};
$('#medicalSearch').oninput=()=>{resetListPage('medical');if(canUseIndependentMedicalList())renderRemoteMedical({refresh:false});else renderMedical()};$('#medicalFilter').onchange=()=>{resetListPage('medical');if(canUseIndependentMedicalList())renderRemoteMedical({refresh:false});else renderMedical()};$$('[data-medical-quick]').forEach(el=>{const go=()=>{const v=el.dataset.medicalQuick;medicalQuickFilter=(medicalQuickFilter===v&&v!=='all')?'all':v;resetListPage('medical');if(canUseIndependentMedicalList())renderRemoteMedical({refresh:false});else renderMedical()};el.onclick=go;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}});$('#medicalForm [name="medicalDate"]').onchange=e=>{const f=$('#medicalForm');if(currentUser?.source==='supabase')suggestMedicalExpiry()};ModalUI.enhance($('#medicalModal'),{size:'wide'});$('#closeMedicalModal').onclick=$('#cancelMedical').onclick=()=>$('#medicalModal').close();$('#medicalModal').addEventListener('close',()=>{medicalDetailSerial++;independentMedicalDetailTarget=null;resetMedicalFeedbackSubject()});$('#saveMedicalAppointment').onclick=saveRemoteMedicalAppointment;$('#editMedicalAppointment').onclick=()=>{const v=currentRemoteMedicalTarget();if(v)setMedicalAppointmentEditor(v,true)};$('#cancelMedicalAppointmentEdit').onclick=()=>{const v=currentRemoteMedicalTarget();if(v)setMedicalAppointmentEditor(v,false)};$('#cancelMedicalAppointment').onclick=cancelRemoteMedicalAppointment;$('#registerMedicalAppointmentResult').onclick=startMedicalAppointmentResult;$('#addMedicalRecognition').onclick=()=>showMedicalRecognitionEditor('direct');$('#cancelMedicalRecognitionEdit').onclick=()=>showMedicalRecognitionEditor('closed');$('#medicalResult').onchange=medicalResultControls;$('#medicalForm').onsubmit=e=>{e.preventDefault();const form=e.currentTarget;if(currentUser?.source==='supabase')return saveRemoteMedical(form);const fd=new FormData(form);medicals.push({id:uid('m'),playerId:selectedMedicalPlayerId,date:fd.get('medicalDate')||'',expiry:fd.get('medicalExpiry')||'',validatedAt:isoToday()});saveMedicals();recordAudit('Reconocimiento médico registrado',selectedMedicalPlayerId,`${fmt(fd.get('medicalDate'))} → ${fmt(fd.get('medicalExpiry'))}`);$('#medicalModal').close();renderMedical();renderClub()};

$$('#accountProfileModal [data-account-tab]').forEach(b=>b.onclick=()=>setSimpleTabs('#accountProfileModal',b.dataset.accountTab));$$('#medicalModal [data-medical-tab]').forEach(b=>b.onclick=()=>setMedicalTab(b.dataset.medicalTab));$$('#medicalModal .medical-close').forEach(b=>b.onclick=()=>$('#medicalModal').close());$('#openCoachModal').onclick=()=>openCoachForNew();if($('#coachPersonSelect'))$('#coachPersonSelect').onchange=e=>{const id=e.currentTarget.value;if(id)applyCoachPersonToForm(id)};$('#closeCoachModal').onclick=$('#cancelCoach').onclick=()=>$('#coachModal').close();['coachCategoryFilter','coachTeamFilter','coachRoleFilter','coachMedicalFilter','coachLicenseFilter','coachDelegateFilter','coachBenchFilter','coachPlayerFilter','coachStatusFilter'].forEach(id=>{const el=$('#'+id);if(el)el.onchange=()=>{resetListPage('coaches');renderCoaches()}});if($('#coachSearch'))$('#coachSearch').oninput=()=>{resetListPage('coaches');renderCoaches()};$('#coachForm').onsubmit=async e=>{e.preventDefault();if(currentUser?.source==='supabase')return saveRemoteCoach(e.currentTarget);if(!can('coaches.manage'))return;const fd=new FormData(e.currentTarget),old=coaches.find(c=>c.id===editingCoachId),fullName=[fd.get('firstName'),fd.get('lastName1'),fd.get('lastName2')].filter(Boolean).join(' '),item={id:editingCoachId||uid('c'),userId:old?.userId||null,name:fullName,firstName:fd.get('firstName'),lastName1:fd.get('lastName1'),lastName2:fd.get('lastName2'),email:fd.get('email')||'',phone:fd.get('phone')||'',assignments:pendingCoachAssignments.map(a=>({...a})),hasLicense:old?.hasLicense||false,licenseType:old?.licenseType||'',licenseNumber:old?.licenseNumber||'',delegateCourse:old?.delegateCourse||false,notes:old?.notes||'',active:fd.get('active')==='yes'};if(editingCoachId)coaches=coaches.map(c=>c.id===editingCoachId?item:c);else coaches.push(item);saveCoaches();recordAudit('Entrenador actualizado','',item.name);editingCoachId=null;pendingCoachAssignments=[];e.currentTarget.reset();coachReturnToPerson=null;$('#coachModal').close();renderCoaches();renderStructure()};
$('#addCoachAssignment').onclick=async()=>{try{const old=coaches.find(c=>c.id===editingCoachId),personId=old?.personId||selectedCoachPersonId||$('#coachPersonSelect')?.value;if(currentUser?.source==='supabase'&&personId){const ok=await ensureMinorCoachAssignmentAllowed(personId);if(!ok){setCoachAssignmentGuard('No se puede añadir esta asignación. El entrenador es menor y todavía no consta la autorización expresa de su tutor.');return}}setCoachAssignmentGuard('');const team=$('#coachAssignmentTeam').value,role=$('#coachAssignmentRole').value,start=$('#coachAssignmentStart').value,endValue=$('#coachAssignmentEnd').value,end=endValue||'9999-12-31';if(!team||!start){showAppMessage('Selecciona equipo y completa la fecha de inicio.');return}if(endValue&&endValue<start){showAppMessage('La fecha de fin no puede ser anterior al inicio.');return}let replacePrincipal=false;if(role==='first'){const conflicts=coaches.filter(c=>c.id!==editingCoachId).flatMap(c=>(c.assignments||[]).filter(a=>a.teamId===team&&a.coachRole==='first'&&!a.cancelledAt&&!(end<(a.startDate||'0000-01-01')||start>(a.endDate||'9999-12-31'))).map(a=>({coach:c,assignment:a})));if(conflicts.length){const names=[...new Set(conflicts.map(x=>x.coach.name))].join(', ');if(!await showAppConfirm({message:`${coachTeamName(team)} ya tiene como entrenador principal a ${names}. ¿Quieres finalizar esa etapa y asignar a este entrenador como nuevo principal desde ${fmt(start)}?`,tone:'warning'})){setCoachAssignmentGuard('La asignación no se ha añadido porque el equipo ya tiene entrenador principal en ese periodo.');return}replacePrincipal=true}}const ownIndex=pendingCoachAssignments.findIndex(a=>{const aEnd=a.endDate||'9999-12-31';return a.teamId===team&&!(end<(a.startDate||'0000-01-01')||start>aEnd)});if(ownIndex>=0){const previous=pendingCoachAssignments[ownIndex];if(previous.coachRole===role){showAppMessage('Ya existe una asignación solapada para ese equipo.');return}if(!await showAppConfirm({message:`Este entrenador ya figura como ${coachRoleLabel(previous.coachRole)} de ${coachTeamName(team)} en ese periodo. ¿Quieres cambiar su función a ${coachRoleLabel(role)} desde ${fmt(start)}?`}))return;const previousStart=previous.startDate||start;if(start<=previousStart){pendingCoachAssignments.splice(ownIndex,1,{teamId:team,coachRole:role,startDate:start,endDate:endValue||'',replacePrincipal});}else{const d=new Date(`${start}T12:00:00`);d.setDate(d.getDate()-1);const previousDay=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;pendingCoachAssignments[ownIndex]={...previous,endDate:previousDay};pendingCoachAssignments.push({teamId:team,coachRole:role,startDate:start,endDate:endValue||'',replacePrincipal});}renderCoachAssignments();setCoachAssignmentGuard(replacePrincipal?'Al guardar, se cambiará la función de este entrenador y se finalizará la etapa del entrenador principal anterior, conservando el histórico.':'Al guardar, se cambiará la función del entrenador conservando el histórico anterior cuando corresponda.','ok');return}const added=addAssignmentFrom('coachAssignment',pendingCoachAssignments,renderCoachAssignments);if(added&&replacePrincipal){pendingCoachAssignments[pendingCoachAssignments.length-1].replacePrincipal=true;renderCoachAssignments();setCoachAssignmentGuard('Al guardar, se finalizará la asignación del entrenador principal anterior y se conservará en el histórico.','ok')}}catch(err){setCoachAssignmentGuard(`No se ha podido comprobar la asignación: ${err.message||err}`)}};
if($('#minorCoachConsentConfirm'))$('#minorCoachConsentConfirm').onclick=submitMinorCoachConsent;
if($('#closeMinorCoachConsent'))$('#closeMinorCoachConsent').onclick=()=>{$('#minorCoachConsentModal').close();pendingMinorConsentAction=null};
if($('#cancelMinorCoachConsent'))$('#cancelMinorCoachConsent').onclick=()=>{$('#minorCoachConsentModal').close();pendingMinorConsentAction=null};

{
  const openClubUser=$('#openClubUserModal'),clubUserForm=$('#clubUserForm'),clubUserModal=$('#clubUserModal'),closeClubUser=$('#closeClubUserModal'),cancelClubUser=$('#cancelClubUser'),clubUserRole=$('#clubUserRole'),addClubUserAssignment=$('#addClubUserAssignment');
  if(openClubUser&&clubUserForm&&clubUserModal)openClubUser.onclick=()=>{pendingUserAssignments=[];clubUserForm.reset();syncCoachUserFields();clubUserModal.showModal()};
  if(closeClubUser&&clubUserModal)closeClubUser.onclick=()=>clubUserModal.close();
  if(cancelClubUser&&clubUserModal)cancelClubUser.onclick=()=>clubUserModal.close();
  if(clubUserRole)clubUserRole.onchange=syncCoachUserFields;
  if(addClubUserAssignment)addClubUserAssignment.onclick=()=>addAssignmentFrom('clubUserAssignment',pendingUserAssignments,renderUserAssignments);
  if(clubUserForm)clubUserForm.onsubmit=e=>{e.preventDefault();if(!can('people.manage'))return;const fd=new FormData(e.currentTarget),email=String(fd.get('email')).toLowerCase(),role=fd.get('role');let u=users.find(x=>x.email.toLowerCase()===email);if(role==='coach'&&!pendingUserAssignments.length){showAppMessage('Añade al menos una asignación de equipo.');return}if(u){u=normalizeUser(u);if(hasRole(u,role)){showAppMessage('Esa persona ya tiene ese perfil.');return}u.roles.push(role);u.name=fd.get('name')||u.name;u.active=true;if(role==='coach'){let c=coaches.find(x=>x.userId===u.id);const data={name:u.name,assignments:pendingUserAssignments.map(a=>({...a})),hasLicense:fd.get('hasLicense')==='yes',licenseType:fd.get('licenseType')||'',delegateCourse:fd.get('delegateCourse')==='yes',active:true};if(c)Object.assign(c,data);else coaches.push({id:uid('c'),userId:u.id,...data})}recordAudit('Perfil añadido a persona','',`${u.name} · ${roleLabel(role)}`)}else{const password=fd.get('password');if(!password||String(password).length<6){showAppMessage('Para una cuenta nueva indica una contraseña inicial de al menos 6 caracteres.');return}const person={id:uid('person'),name:fd.get('name'),email,dni:'',createdAt:isoToday(),mergedFrom:[]};persons.push(person);u={id:uid('u-person'),personId:person.id,name:fd.get('name'),email,phone:'',password,roles:[role],active:true};users.push(u);if(role==='coach')coaches.push({id:uid('c'),userId:u.id,name:u.name,assignments:pendingUserAssignments.map(a=>({...a})),hasLicense:fd.get('hasLicense')==='yes',licenseType:fd.get('licenseType')||'',delegateCourse:fd.get('delegateCourse')==='yes',active:true});recordAudit('Persona interna creada','',`${u.name} · ${roleLabel(role)}`)}saveUsers();saveCoaches();writeJSON(K.persons,persons);pendingUserAssignments=[];clubUserModal?.close();renderClubUsers();renderCoaches()};
}

if($('#regPeoplePersonSearch'))$('#regPeoplePersonSearch').oninput=()=>{resetListPage('persons');paintRemotePersonsPage();};
if($('#regPeoplePersonFilter'))$('#regPeoplePersonFilter').onchange=()=>{resetListPage('persons');paintRemotePersonsPage();};
if($('#regPeopleClearFilters'))$('#regPeopleClearFilters').onclick=()=>{$('#regPeoplePersonSearch').value='';$('#regPeoplePersonFilter').value='all';resetListPage('persons');paintRemotePersonsPage();};
if($('#openPersonModal'))$('#openPersonModal').onclick=()=>{if(!can('people.manage'))return;$('#personForm').reset();$('#personModal').showModal()};if($('#closePersonModal'))$('#closePersonModal').onclick=$('#cancelPerson').onclick=()=>$('#personModal').close();if($('#personForm'))$('#personForm').onsubmit=e=>{e.preventDefault();createRemotePerson(e.currentTarget)};if($('#closePersonAdminModal'))$('#closePersonAdminModal').onclick=()=>$('#personAdminModal').close();if($('#personAdminIdentityForm'))$('#personAdminIdentityForm').onsubmit=e=>{e.preventDefault();savePersonAdminIdentity(e.currentTarget)};if($('#savePersonRoles'))$('#savePersonRoles').onclick=savePersonAdminRoles;if($('#linkPersonAuth'))$('#linkPersonAuth').onclick=linkPersonAuth;if($('#createTemporaryAccess'))$('#createTemporaryAccess').onclick=createTemporaryAccessForSelectedPerson;if($('#resendInternalInvitation'))$('#resendInternalInvitation').onclick=resendInternalInvitationForSelectedPerson;$$('#personAdminTabs [data-person-tab]').forEach(b=>b.onclick=()=>setPersonAdminTab(b.dataset.personTab));
function closeTeamModal(){const d=$('#teamModal');editingTeamId=null;selectedRffmTeamId=null;if(d?.open)d.close();}
$('#openTeamModal').onclick=()=>{if(!can('structure.manage')||dbStructureLoaded)return;editingTeamId=null;selectedRffmTeamId=null;$('#teamForm').reset();fillTeamCategorySelect();$('#teamModalTitle').textContent='Nuevo equipo';$('#teamModalSeason').textContent=`Temporada ${seasonName(currentSeasonId)}`;$('#teamModal').showModal()};$('#closeTeamModal').onclick=$('#cancelTeam').onclick=closeTeamModal;$('#teamModal')?.addEventListener('cancel',e=>{e.preventDefault();closeTeamModal()});$('#teamModal')?.addEventListener('close',()=>{editingTeamId=null;selectedRffmTeamId=null});$('#teamForm').onsubmit=e=>{e.preventDefault();saveUnifiedTeam(e.currentTarget)};
const seasonContextSelect=$('#seasonContextSelect');if(seasonContextSelect)seasonContextSelect.onchange=async e=>{setDbContextSeason(e.currentTarget.value);if(activeClubViewId()==='structureView')renderStructure();if(activeClubViewId()==='clubView'){resetListPage('club');invalidateFichasRead();await renderRemoteClub({refresh:true})}if(activeClubViewId()==='equipmentView')await loadEquipmentData({tab:equipmentTab})};
$('#openSeasonModal').onclick=()=>{if(!can('structure.manage'))return;$('#seasonForm').reset();$('#seasonModal').showModal()};$('#closeSeasonModal').onclick=$('#cancelSeason').onclick=()=>$('#seasonModal').close();$('#seasonForm').onsubmit=e=>{e.preventDefault();if(!can('structure.manage'))return;const fd=new FormData(e.currentTarget);if(fd.get('endDate')<fd.get('startDate')){showAppMessage('La fecha fin no puede ser anterior.');return}seasons.push({id:uid('s'),name:fd.get('name'),startDate:fd.get('startDate'),endDate:fd.get('endDate'),active:true});saveSeasons();recordAudit('Temporada creada','',fd.get('name'));$('#seasonModal').close();renderStructure()};


// V93: una sesion autenticada no implica que el estado cargado en memoria siga vigente.
// Revalidamos contra Supabase al volver a la app y antes de aceptar una accion tras inactividad.
const SESSION_CONTEXT_MAX_IDLE_MS=15*60*1000;
const SESSION_HIDDEN_REFRESH_MS=5*60*1000;
const SESSION_FOCUS_REFRESH_MS=60*1000;
// V93.5: politica funcional de sesion independiente de la caducidad tecnica del JWT.
const APP_SESSION_INACTIVITY_MS=12*60*60*1000;
const APP_SESSION_MAX_LIFETIME_MS=7*24*60*60*1000;
let sessionLastInteractionAt=Number(localStorage.getItem(K.authLastActivity)||Date.now()),sessionLastActivityWriteAt=Number(localStorage.getItem(K.authLastActivity)||0),sessionHiddenAt=null,sessionRevalidationPromise=null,sessionLastServerRefreshAt=Date.now(),versionCheckPromise=null,sessionExpiryPromise=null;
const SESSION_ACTIVITY_WRITE_THROTTLE_MS=60*1000;
function persistSessionActivity(now=Date.now(),force=false){
  sessionLastInteractionAt=now;
  if(force||!sessionLastActivityWriteAt||now-sessionLastActivityWriteAt>=SESSION_ACTIVITY_WRITE_THROTTLE_MS){localStorage.setItem(K.authLastActivity,String(now));sessionLastActivityWriteAt=now;}
  if(!localStorage.getItem(K.authSessionStarted))localStorage.setItem(K.authSessionStarted,String(now));
}
function clearAppSessionPolicy(){localStorage.removeItem(K.authLastActivity);localStorage.removeItem(K.authSessionStarted);sessionLastActivityWriteAt=0;}
function appSessionExpiryReason(now=Date.now()){const last=Number(localStorage.getItem(K.authLastActivity)||sessionLastInteractionAt||now),started=Number(localStorage.getItem(K.authSessionStarted)||now);if(now-last>=APP_SESSION_INACTIVITY_MS)return 'inactivity';if(now-started>=APP_SESSION_MAX_LIFETIME_MS)return 'max_lifetime';return null;}
function isDefinitiveAuthError(err){const m=String(err?.message||err||'').toLowerCase();return /invalid refresh token|refresh token.*not found|session.*not found|user.*not found|jwt.*expired|invalid jwt|not authenticated/.test(m);}
function sessionExpiryMessage(reason){return reason==='max_lifetime'?'Por seguridad, han pasado 7 días desde el inicio de esta sesión. Debes iniciar sesión de nuevo para continuar.':'Han pasado más de 12 horas desde tu última actividad. Debes iniciar sesión de nuevo para continuar.';}
async function expireLocalSession(reason='inactivity'){
  if(sessionExpiryPromise)return sessionExpiryPromise;
  sessionExpiryPromise=(async()=>{
    const d=$('#sessionExpiredModal'),text=$('#sessionExpiredText'),go=$('#sessionExpiredLogin');
    if(text)text.textContent=sessionExpiryMessage(reason);
    if(d&&!d.open){try{d.showModal()}catch{}}
    authDiag('APP_SESSION_EXPIRED',{reason,storage:authStorageSummary()});
    try{if(sb)await tracedSignOut('app_session_expired_'+reason,{scope:'local'})}catch(err){authDiag('APP_SESSION_SIGNOUT_ERROR',{reason,error:String(err?.message||err)})}
    clearAppSessionPolicy();currentUser=null;currentRole=null;localStorage.removeItem(K.sessionRole);
    if(go){go.disabled=false;go.onclick=()=>{try{d?.close()}catch{}showAuth('login');sessionExpiryPromise=null;};}
    else{showAuth('login');sessionExpiryPromise=null;}
    return false;
  })();
  return sessionExpiryPromise;
}
async function localSessionLogout(message){authDiag('LOCAL_SESSION_LOGOUT',{message:message||null,storage:authStorageSummary()});try{if(sb)await tracedSignOut('local_session_logout',{scope:'local'})}catch{}clearAppSessionPolicy();resetSensitiveContextForIdentityChange();currentUser=null;currentRole=null;localStorage.removeItem(K.sessionRole);showAuth('login');if(message)showAppMessage(message);return false;}
function activeClubViewId(){return ['clubView','medicalView','coachesView','structureView','rostersView','historyView','usersView','personsView','equipmentView','sponsorsView'].find(v=>$('#'+v)?.classList.contains('active'))||null}
function navigationSnapshot(remoteVersion=''){
  if(!currentUser||!currentRole)return null;
  return {createdAt:Date.now(),targetVersion:remoteVersion||'',role:currentRole,view:activeClubViewId(),accountOpen:Boolean($('#accountProfileModal')?.open),accountTab:activeAccountTab(),coachOpen:Boolean($('#coachModal')?.open),coachId:editingCoachId||null,coachTab:activeCoachAdminTab(),equipmentTab:equipmentTab||'summary'};
}
function saveNavigationSnapshot(remoteVersion=''){
  try{const snap=navigationSnapshot(remoteVersion);if(!snap)return;localStorage.setItem(remoteVersion?K.navResume:K.navLive,JSON.stringify(snap));}catch{}
}
async function restoreNavigationSnapshot(allowLive=false){
  let snap=null,source='';
  try{snap=JSON.parse(localStorage.getItem(K.navResume)||'null');source='version';if(!snap&&allowLive){snap=JSON.parse(localStorage.getItem(K.navLive)||'null');source='live'}}catch{}
  if(!snap)return false;
  if(source==='version')localStorage.removeItem(K.navResume);
  const maxAge=source==='version'?5*60*1000:24*60*60*1000;
  if(Date.now()-Number(snap.createdAt||0)>maxAge||snap.targetVersion&&snap.targetVersion!==APP_VERSION||snap.role!==currentRole)return false;
  try{
    if(!['family','player'].includes(currentRole)&&snap.view&&$('#'+snap.view)&&
       (currentRole!=='coach'||snap.view==='rostersView')){setView(snap.view);if(snap.view==='medicalView')await renderRemoteMedical();else if(snap.view==='coachesView')await loadAndRenderCoachesView();else if(snap.view==='structureView')renderStructure();else if(snap.view==='rostersView')await renderAssignedRosters();else if(snap.view==='historyView')await renderInactiveHistory();else if(snap.view==='personsView'&&can('people.manage')){await loadSupabasePersons();renderPersons()}else if(snap.view==='usersView'&&can('people.manage')){setView('personsView');await renderRemotePersons();}else if(snap.view==='sponsorsView'&&can('sponsors.manage'))await loadSponsorAdmin();else if(snap.view==='equipmentView'&&equipmentAllowed()){setEquipmentTab(snap.equipmentTab||storedEquipmentTab(),{persist:true});await loadEquipmentData({preserveTab:true,tab:equipmentTab});}}
    if(snap.accountOpen){openAccountProfile();if(snap.accountTab)setSimpleTabs('#accountProfileModal',snap.accountTab);}
    if(snap.coachOpen&&snap.coachId&&coaches.some(c=>c.id===snap.coachId)){openCoachForEdit(snap.coachId);if(snap.coachTab)await coachAdminTab(snap.coachTab);}
    authDiag('NAVIGATION_RESTORED',{source,view:snap.view,account_tab:snap.accountTab,coach_id:snap.coachId,coach_tab:snap.coachTab});return true;
  }catch(err){authDiag('NAVIGATION_RESTORE_ERROR',{error:String(err?.message||err)});return false;}
}
async function checkPublishedVersion(){
  if(versionCheckPromise)return versionCheckPromise;
  versionCheckPromise=(async()=>{
    try{
      const r=await fetch(`version.json?ts=${Date.now()}`,{cache:'no-store'});
      if(!r.ok)return true;
      const info=await r.json(),remote=String(info?.version||'').trim();
      if(!remote||remote===APP_VERSION)return true;
      saveNavigationSnapshot(remote);
      // V93.7: conservar un snapshot minimo de navegacion antes de actualizar.
      // V93.4.1: una version obsoleta no puede continuar ni cancelar la actualizacion.
      // showAppMessage() deja una unica accion y, al cerrarse, forzamos una navegacion con cache-busting.
      showAppMessage(`Hay una nueva version de la aplicacion disponible (v${remote}). Es necesario actualizar antes de continuar.`);
      try{
        if('serviceWorker' in navigator){
          const regs=await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map(reg=>reg.unregister()));
        }
        if('caches' in window){
          const keys=await caches.keys();
          await Promise.all(keys.map(k=>caches.delete(k)));
        }
      }catch(err){console.warn('V93.4.1 limpieza previa a actualizacion',err)}
      const u=new URL(location.href);
      u.searchParams.set('appVersion',remote);
      u.searchParams.set('_reload',Date.now().toString());
      location.assign(u.toString());
      return false;
    }catch(err){console.warn('V93.3 comprobacion de version',err);return true}
    finally{versionCheckPromise=null}
  })();
  return versionCheckPromise;
}
function activeAccountTab(){
  const root=$('#accountProfileModal');
  if(!root?.open)return null;
  return root.querySelector('[data-account-tab].active')?.dataset?.accountTab||'profile';
}
function activeCoachAdminTab(){
  const root=$('#coachModal');
  if(!root?.open)return null;
  return root.querySelector('[data-coach-tab].active')?.dataset?.coachTab||'summary';
}
async function refreshHotContextPreservingNavigation(){
  // V93.4: revalidar en caliente NO es arrancar la aplicacion.
  // Esta funcion refresca datos/contexto sin llamar a showApp(), setView() ni cerrar modales.
  const view=activeClubViewId();
  const accountTab=activeAccountTab();
  const coachTab=activeCoachAdminTab();
  const coachId=editingCoachId;

  if(['family','player'].includes(currentRole)){
    await renderRemoteFamily({silent:true,refresh:true});
  }else{
    if(view==='clubView')await renderRemoteClub({silent:true,refresh:true});
    else if(view==='medicalView')await renderRemoteMedical({refresh:true});
    else if(view==='coachesView'){markListMetric('coaches','remoteRefreshes');renderCoaches();}
    else if(view==='structureView'){/* Sin repintado: loadSupabaseStructure ya actualizo los datos fuente. */}
    else if(view==='rostersView')await renderAssignedRosters();
    else if(view==='historyView')await renderInactiveHistory();
    else if(view==='personsView'&&can('people.manage'))await renderRemotePersons()
    else if(view==='usersView'&&can('people.manage')){/* Vista derivada local: conservar DOM si no cambia el contexto. */}
  }

  // Perfil propio: conservar exactamente la subpestana abierta y refrescar su contenido.
  if(accountTab){
    $('#accountProfileMeta').textContent=currentUser.email||currentUser.name||'';
    $('#accountProfileRoles').innerHTML=availableRoles(currentUser).map(r=>`<span class="role-badge">${esc(roleLabel(r))}</span>`).join('');
    if($('#accountPhone'))$('#accountPhone').value=currentUser.phone||'';
    const c=coaches.find(x=>x.personId===currentUser.personId||x.userId===currentUser.authUserId);
    const av=$('#selfCoachAvailabilityWrap'),tab=$('#accountAvailabilityTab'),empty=$('#accountNoCoachAvailability');
    if(av){av.hidden=!c;if(c)renderCoachAvailabilityPanel('#selfCoachAvailabilityPanel',c,{self:true})}
    if(tab)tab.hidden=!c;if(empty)empty.hidden=!!c;
    setSimpleTabs('#accountProfileModal',accountTab);
  }

  // Ficha administrativa: conservar entrenador y pestana; reconstruir solo el panel activo.
  if(coachTab&&coachId&&$('#coachModal')?.open){
    editingCoachId=coachId;
    const c=coaches.find(x=>x.id===coachId);
    if(c){
      if(coachTab==='summary')renderCoachAdminSummary(c);
      else if(coachTab==='availability')renderCoachAvailabilityPanel('#coachAvailabilityPanel',c);
      else if(coachTab==='medical')renderCoachAdminMedical(c);
      else if(coachTab==='history')renderCoachAdminHistory(c);
      else if(coachTab==='teams'){
        pendingCoachAssignments=(c.assignments||[]).filter(a=>assignmentState(a)!=='finished').map(a=>({...a}));
        renderCoachAssignments();
      }else if(coachTab==='data')renderCoachNormalizedSummary(c);
    }
    const modal=$('#coachModal');
    modal.querySelectorAll('[data-coach-tab]').forEach(b=>{const on=b.dataset.coachTab===coachTab;b.classList.toggle('active',on);b.setAttribute('aria-selected',on?'true':'false')});
    modal.querySelectorAll('[data-coach-panel]').forEach(x=>x.classList.toggle('active',x.dataset.coachPanel===coachTab));
  }
}
async function revalidateActiveSession(reason='resume'){
  if(!sb||!currentUser||currentUser.source!=='supabase')return true;
  if(sessionRevalidationPromise)return sessionRevalidationPromise;
  sessionRevalidationPromise=(async()=>{
    saveNavigationSnapshot();authDiag('REVALIDATE_BEGIN',{reason,storage:authStorageSummary()});
    try{
      // V93.5: primero recuperar/refrescar la sesion persistida. En navegador el auto-refresh
      // se pausa en segundo plano, por lo que getUser() directo podia encontrar un JWT caducado.
      const expiry=appSessionExpiryReason();
      if(expiry==='inactivity')return await expireLocalSession('inactivity');
      if(expiry==='max_lifetime')return await expireLocalSession('max_lifetime');
      let {data:sessionData,error:sessionError}=await sb.auth.getSession();
      authDiag('REVALIDATE_GET_SESSION',{reason,error:sessionError?String(sessionError.message||sessionError):null,session:authSessionSummary(sessionData?.session),storage:authStorageSummary()});
      if(sessionError){
        // Un fallo temporal de red NO equivale a logout. Solo errores Auth definitivos cierran sesion.
        if(isDefinitiveAuthError(sessionError))return await localSessionLogout('La sesion ya no es valida. Inicia sesion de nuevo.');
        console.warn('V93.5 getSession temporal',sessionError);return true;
      }
      if(!sessionData?.session)return await localSessionLogout('La sesion ya no esta disponible. Inicia sesion de nuevo.');
      const {data,error}=await sb.auth.getUser();
      if(error||!data?.user){
        if(error&&isDefinitiveAuthError(error))return await localSessionLogout('La sesion ya no es valida. Inicia sesion de nuevo.');
        console.warn('V93.5 getUser temporal',error);return true;
      }
      const previousRole=currentRole;
      let fresh=await loadIdentityWithPending(data.user);
      let roles=availableRoles(fresh);
      authDiag('REVALIDATE_ROLES',{reason,previous_role:previousRole,roles:[...roles],role_changed:!roles.includes(previousRole)});
      // V94.1.4: una sola lectura no puede degradar el perfil activo. Durante resets o
      // cambios de datos puede existir una lectura transitoria; confirmar antes de cambiar permisos.
      if(previousRole&&!roles.includes(previousRole)){
        await new Promise(resolve=>setTimeout(resolve,150));
        const confirmed=await loadIdentityWithPending(data.user);
        const confirmedRoles=availableRoles(confirmed);
        authDiag('REVALIDATE_ROLES_CONFIRMED',{reason,previous_role:previousRole,first_roles:[...roles],confirmed_roles:[...confirmedRoles],role_changed:!confirmedRoles.includes(previousRole)});
        fresh=confirmed;roles=confirmedRoles;
      }
      currentUser=fresh;
      if(!roles.length){currentRole=null;localStorage.removeItem(K.sessionRole);regPeopleShowOnboarding();return true;}
      await loadSupabaseStructure();
      const roleChanged=!roles.includes(previousRole);
      currentRole=roleChanged?(roles[0]||null):previousRole;
      localStorage.setItem(K.sessionRole,currentRole);
      if(roleChanged){showApp();showAppMessage('Tus permisos han cambiado. La aplicacion ha actualizado la navegacion disponible.');}
      else await refreshHotContextPreservingNavigation();
      // Revalidar por foco/visibilidad no cuenta como actividad humana.
      sessionLastServerRefreshAt=Date.now();
      return true;
    }catch(err){
      // Datos/contexto pueden fallar temporalmente. No destruir una sesion Auth valida por ello.
      authDiag('REVALIDATE_ERROR',{reason,error:String(err?.message||err),storage:authStorageSummary()});
      console.warn('V93.6 revalidacion temporal; se conserva la sesion',err);
      return true;
    }finally{sessionRevalidationPromise=null}
  })();
  return sessionRevalidationPromise;
}
document.addEventListener('visibilitychange',async()=>{
  if(document.hidden){sessionHiddenAt=Date.now();saveNavigationSnapshot();authDiag('VISIBILITY_HIDDEN');return}
  const hiddenFor=sessionHiddenAt?Date.now()-sessionHiddenAt:0;sessionHiddenAt=null;authDiag('VISIBILITY_VISIBLE',{hidden_ms:hiddenFor,storage:authStorageSummary()});
  if(!(await checkPublishedVersion()))return;
  if(hiddenFor>=SESSION_HIDDEN_REFRESH_MS)await revalidateActiveSession('visibility');
});
window.addEventListener('focus',async()=>{
  authDiag('WINDOW_FOCUS',{since_server_refresh_ms:Date.now()-sessionLastServerRefreshAt,storage:authStorageSummary()});
  // V93.3: foco y visibility pueden llegar juntos. Las promesas compartidas evitan
  // revalidaciones duplicadas y la vista activa se conserva tras refrescar contexto.
  if(!(await checkPublishedVersion()))return;
  if(Date.now()-sessionLastServerRefreshAt>=SESSION_FOCUS_REFRESH_MS)await revalidateActiveSession('focus');
});
let suppressIdleWakeClickPending=false,idleWakeClickTimer=null;
function armIdleWakeClickSuppression(trigger){
  suppressIdleWakeClickPending=true;
  if(idleWakeClickTimer)clearTimeout(idleWakeClickTimer);
  idleWakeClickTimer=setTimeout(()=>{suppressIdleWakeClickPending=false;idleWakeClickTimer=null},5000);
  authDiag('IDLE_WAKE_REVALIDATION',{trigger,idle_ms:Date.now()-sessionLastInteractionAt});
}
function suppressIdleWakeClick(e){
  if(!suppressIdleWakeClickPending)return;
  suppressIdleWakeClickPending=false;
  if(idleWakeClickTimer){clearTimeout(idleWakeClickTimer);idleWakeClickTimer=null}
  e.preventDefault();e.stopImmediatePropagation();
  authDiag('IDLE_WAKE_CLICK_SUPPRESSED',{target_id:e.target?.id||null,target_tag:e.target?.tagName||null});
}
function registerRealUserActivity(e){
  if(!currentUser||currentUser.source!=='supabase'){persistSessionActivity();return}
  const idle=Date.now()-sessionLastInteractionAt;
  if(idle<SESSION_CONTEXT_MAX_IDLE_MS){persistSessionActivity();return}
  // V94.1.4: el gesto que despierta una sesion inactiva solo revalida. No puede
  // reutilizarse como click sobre un control que haya cambiado durante showApp().
  if(e.type==='pointerdown'||(e.type==='keydown'&&(e.key==='Enter'||e.key===' ')))armIdleWakeClickSuppression(e.type);
  e.preventDefault();e.stopImmediatePropagation();
  revalidateActiveSession('idle-action').then(ok=>{if(ok)persistSessionActivity(Date.now(),true)});
}
document.addEventListener('click',suppressIdleWakeClick,true);
document.addEventListener('pointerdown',registerRealUserActivity,true);
document.addEventListener('keydown',registerRealUserActivity,true);

if($('#openAuthDiagnostic'))$('#openAuthDiagnostic').onclick=openAuthDiagnostic;
if($('#openAuthDiagnosticAuthenticated'))$('#openAuthDiagnosticAuthenticated').onclick=openAuthDiagnostic;
if($('#closeAuthDiagnostic'))$('#closeAuthDiagnostic').onclick=()=>$('#authDiagnosticModal')?.close();
if($('#refreshAuthDiagnostic'))$('#refreshAuthDiagnostic').onclick=()=>{$('#authDiagnosticOutput').value=authDiagText()};
if($('#copyAuthDiagnostic'))$('#copyAuthDiagnostic').onclick=async()=>{const t=authDiagText();try{await navigator.clipboard.writeText(t);showAppMessage('Diagnóstico copiado. Pégalo en el chat.')}catch{$('#authDiagnosticOutput').value=t;$('#authDiagnosticOutput').select();showAppMessage('No se ha podido copiar automáticamente. El texto queda seleccionado.')}};
if($('#clearAuthDiagnostic'))$('#clearAuthDiagnostic').onclick=()=>{localStorage.removeItem(K.authDiag);authDiag('DIAGNOSTIC_CLEARED');$('#authDiagnosticOutput').value=authDiagText()};
if(sb){sb.auth.onAuthStateChange((event,session)=>{authDiag('AUTH_STATE_'+event,{session:authSessionSummary(session),storage:authStorageSummary()});});}
window.addEventListener('online',()=>authDiag('NETWORK_ONLINE'));
window.addEventListener('offline',()=>authDiag('NETWORK_OFFLINE'));
window.addEventListener('pagehide',()=>authDiag('PAGEHIDE',{storage:authStorageSummary()}));
window.addEventListener('pageshow',e=>authDiag('PAGESHOW',{persisted:Boolean(e.persisted),storage:authStorageSummary()}));
window.addEventListener('storage',e=>{
  const key=String(e.key||'');
  // V96.4.27: never diagnose writes to the diagnostic channel itself. storage events are
  // delivered to the OTHER tabs on the same origin; logging such an event back to
  // localStorage creates an endless cross-tab ping-pong (diag -> storage -> diag -> ...).
  if(key.startsWith('yebenes-auth-diagnostic-v1'))return;
  const ownAuthStorageChange=key===SUPABASE_AUTH_STORAGE_KEY;
  const relevantSessionKey=ownAuthStorageChange||key===K.authLastActivity||key===K.authSessionStarted||key===K.sessionRole||key===K.navResume||key===K.navLive;
  if(relevantSessionKey)authDiag('STORAGE_EVENT',{key:key||null,old_present:e.oldValue!==null,new_present:e.newValue!==null,auth_storage_change:ownAuthStorageChange,token_present:authTokenStoragePresent()});
  // V96.4.26: ignore Auth/session writes from the other Yebenes environments. Supabase
  // already synchronizes token refreshes; a token mutation must not rebuild the application.
  // Only disappearance of THIS environment's persisted session requires revalidation/logout.
  if(ownAuthStorageChange&&e.oldValue!==null&&e.newValue===null&&currentUser?.source==='supabase')
    revalidateActiveSession('storage-session-removed');
});

let authTokenWasPresent=authTokenStoragePresent();
setInterval(()=>{
  const nowPresent=authTokenStoragePresent();
  if(nowPresent!==authTokenWasPresent){authDiag(nowPresent?'AUTH_TOKEN_STORAGE_APPEARED':'AUTH_TOKEN_STORAGE_DISAPPEARED',{previous:authTokenWasPresent,current:nowPresent,storage:authStorageSummary()});authTokenWasPresent=nowPresent;}
},5000);

renderEnvironmentBadge();
initHiddenSupportMode();reloadSessionContext();showSessionRestoring();(async()=>{const themePromise=loadVisualTheme().then(()=>loadClubSponsors());if(await handlePasswordRecovery()){hideSessionRestoring();return;}await restoreSupabaseSession();await themePromise;})();

// V26 development update strategy: deliberately disable Service Workers.
// During rapid prototyping, always prefer the current GitHub Pages deployment.
// Existing localStorage application data is intentionally preserved.
async function disableLegacyServiceWorkers(){
  if (!('serviceWorker' in navigator)) return;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map(reg => reg.unregister()));
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.startsWith('yebenes-')).map(k => caches.delete(k)));
    }
  } catch (e) {
    console.warn('No se pudo limpiar la caché PWA anterior', e);
  }
}

disableLegacyServiceWorkers();

$('#closeDocumentModal')?.addEventListener('click',()=>$('#documentModal').close());


/* V95.3.5 - responsive management sidebar */
const SIDEBAR_PIN_KEY='yebenes-club-sidebar-pinned-v1';
function sidebarDesktop(){return window.matchMedia('(min-width:1100px)').matches}
function sidebarPinned(){return sidebarDesktop()&&localStorage.getItem(SIDEBAR_PIN_KEY)==='1'}
function managementRole(){return canAny('players.read_all','players.read_assigned','medical.read_all','medical.read_assigned','structure.manage','rffm.results.read_all','rffm.results.read_assigned')}
function applyCapabilityNavigation(){
  $$('#clubNav .nav-item').forEach(el=>{
    const allowed=elementCapabilityAllowed(el)&&
      (currentRole!=='coach'||!el.dataset.clubView||el.dataset.clubView==='rostersView');
    el.classList.toggle('hidden',!allowed);
    if(allowed)el.style.removeProperty('display');else el.style.setProperty('display','none','important');
  });
}

function syncClubSidebar(){
  const side=$('#clubSidebar'),back=$('#clubSidebarBackdrop'),btn=$('#sidebarMenuButton'),pin=$('#sidebarPinButton');
  if(!side||!btn)return;
  const allowed=managementRole();
  btn.classList.toggle('hidden',!allowed);
  if(!allowed){side.classList.add('hidden');back?.classList.add('hidden');document.body.classList.remove('club-sidebar-pinned');return}
  const pinned=sidebarPinned();
  document.body.classList.toggle('club-sidebar-pinned',pinned);
  document.body.classList.toggle('club-sidebar-open',pinned || (sidebarDesktop() && !side.classList.contains('hidden')));
  if(pinned){side.classList.remove('hidden');back?.classList.add('hidden');btn.setAttribute('aria-expanded','true')}
  else if(side.classList.contains('hidden'))btn.setAttribute('aria-expanded','false');
  pin?.classList.toggle('active',pinned);pin?.setAttribute('aria-pressed',String(pinned));
  applyCapabilityNavigation();
}
function openClubSidebar(){if(!managementRole())return;applyCapabilityNavigation();$('#clubSidebar')?.classList.remove('hidden');if(sidebarDesktop())document.body.classList.add('club-sidebar-open');if(!sidebarPinned()&&!sidebarDesktop())$('#clubSidebarBackdrop')?.classList.remove('hidden');$('#sidebarMenuButton')?.setAttribute('aria-expanded','true');$('#sidebarMenuButton')?.classList.add('drawer-visible')}
function closeClubSidebar(force=false){if(sidebarPinned()&&!force)return;$('#clubSidebar')?.classList.add('hidden');$('#clubSidebarBackdrop')?.classList.add('hidden');document.body.classList.remove('club-sidebar-open');$('#sidebarMenuButton')?.setAttribute('aria-expanded','false');$('#sidebarMenuButton')?.classList.remove('drawer-visible')}
$('#sidebarMenuButton')?.addEventListener('click',openClubSidebar);
$('#sidebarCloseButton')?.addEventListener('click',()=>{
  if(sidebarPinned()) localStorage.setItem(SIDEBAR_PIN_KEY,'0');
  document.body.classList.remove('club-sidebar-pinned');
  closeClubSidebar(true);
  syncClubSidebar();
});
$('#clubSidebarBackdrop')?.addEventListener('click',()=>closeClubSidebar(true));
$('#sidebarPinButton')?.addEventListener('click',()=>{
  const next=!sidebarPinned();localStorage.setItem(SIDEBAR_PIN_KEY,next?'1':'0');syncClubSidebar();if(!next)closeClubSidebar(true);
});
$('#clubSidebar')?.addEventListener('click',e=>{
  if(!e.target.closest('.nav-item'))return;
  requestAnimationFrame(()=>window.scrollTo({top:0,left:0,behavior:'auto'}));
  if(!sidebarDesktop())closeClubSidebar(true);
});
window.addEventListener('resize',syncClubSidebar);
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(document.querySelector('dialog[open]'))return;closeClubSidebar(true)});
setTimeout(syncClubSidebar,0);

blockPasteOnEmailConfirm(document);bindSpanishIdentityValidation(document);

$('#equipmentNavButton')?.addEventListener('click',()=>{if(equipmentAllowed()){setEquipmentTab(storedEquipmentTab(),{persist:false});requestAnimationFrame(()=>loadEquipmentData({preserveTab:true,tab:equipmentTab}))}});
$$('[data-equipment-tab]').forEach(b=>b.addEventListener('click',()=>{setEquipmentTab(b.dataset.equipmentTab,{persist:true});const key={needs:'equipmentNeeds',stock:'equipmentStock',orders:'equipmentOrders',deliveries:'equipmentDeliveries'}[equipmentTab];if(key)resetListPage(key);saveNavigationSnapshot();renderEquipment()}));
