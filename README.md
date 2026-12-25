# V96.6.68 — QUAL-03A consolidado, correcciones locales verificables

Se incluyen accesibilidad de filtros, semantica de controles de teclado, sintaxis shell segura, ajustes de ordenacion, manejo de rechazo en paginacion, validacion lineal de correo en gestionar-acceso y arreglo de test SEC-NOTIF-A. **NO** se da por superado el Quality Gate ni por resueltas las 153 incidencias. Consultar `docs/quality/QUAL-03A-CONSOLIDADO-V29199.md` antes de promocionar. No hay migraciones SQL nuevas.

## Backend 116 - SEC-NOTIF-TEST: extensiones de programacion (candidata)

- Habilita `pg_cron` (`pg_catalog`) y `pg_net` (`extensions`) con `CREATE EXTENSION IF NOT EXISTS`; comprueba su esquema efectivo.
- Contrato 116 de solo lectura, compatible con TEST y DEMO; no programa trabajos, no guarda secretos, no envia correo y no cambia frontend ni Edge Functions.
- Primera instalacion prevista: workflow existente `INTERNAL - Supabase migrations and contracts`, `source_ref=develop`, `target=TEST`, tras comprobar que no hay otras migraciones pendientes. No ejecutado ni certificado en Supabase al preparar esta candidata.
- El aprovisionamiento seguro de `CRON_SECRET` TEST en Vault/Edge y los dos jobs Cron son pasos posteriores independientes.

## V96.6.65 - Asignacion de equipo: fachada autorizada (migracion 115)

El frontend invoca perf01a_cambiar_equipo_autorizado_v2; mantiene cerrada a authenticated la RPC transaccional v1 de migracion 112. Requiere desplegar y verificar backend 115 y contrato 115 en TEST antes de comprobar el guardado con JWT real. Sin acceso directo a tablas ni ampliacion de permisos de v1.

## V96.6.65 - Escudo oficial local

- Incorpora el escudo aportado por el usuario como `assets/club-shield.png` con transparencia.
- Sustituye enlaces hardcoded del escudo externo en cabeceras, pantalla publica, favicon y apple-touch-icon.
- El tema visual conserva un logo personalizado; si la base de datos mantiene exactamente la URL externa historica, se sustituye por la copia local.
- El PDF de resultados usa el mismo `visualTheme.logo_url` local.
- Se mantiene `assets/jugador-yebenes.png`; no se modifican datos ni permisos.

## V96.6.63 - Avatar local de plantilla y etiquetas deportivas
- Nuevo PNG transparente en assets/jugador-yebenes.png, con uniforme del club y patrocinador Cabify.
- Vista Plantilla de Club y Entrenador: avatar circular, iniciales y dorsal (solo cuando el origen autorizado lo proporcione).
- Foto individual sustituye al avatar solo cuando la lista autorizada aporte una URL de retrato; la RPC 111 actual no incluye foto ni dorsal. Sin nuevas lecturas de documentacion federativa ni ampliacion de permisos.
- Auditoria de assets: lema y fondo son locales; escudo cabecera y favicon siguen externos hasta disponer de copia oficial del escudo.
- Sin cambios SQL, roles, RLS o contratos.

## V96.6.62 - Ficha de adulto autorrepresentado y acceso a validacion previa al equipo
- Perfil Jugador: la cabecera del selector dice "Mi ficha" en lugar de "Mis hijos". Se actualiza tras inicio, regreso al perfil y renderizado de su ficha; el perfil Tutor conserva "Mis hijos".
- Club > Fichas > jugador > Datos: si la inscripcion esta pendiente de revision inicial, se explica por que el selector de equipo esta bloqueado y aparece "Ir a validar datos personales" hacia Resumen > Tramitacion.
- No se elude el requisito de validar datos antes de asignar equipo; no se modifican RPC, RLS, capacidades ni estado de inscripcion. La correccion es de interfaz y comunicacion del circuito.
- Verificaciones locales de sintaxis/arquitectura; pruebas autenticadas en DEVELOP pendientes.

## V96.6.61 - PERF01A plantillas autorizadas y retorno a Estructura
- Mis plantillas y Estructura > Plantilla: lectura ligera con RPC 111 participacion_autorizada_v1 bajo concesion activa y capacidades; cache exclusivamente en memoria, por perfil, temporada y dia. No cargar todas las fichas federativas para mostrar equipos.
- Abrir ficha desde Estructura: hidratar exclusivamente el jugador seleccionado con el lector de detalle existente; mantener activa Estructura y, al cerrar, devolver al equipo y su pestana Plantilla.
- Cache invalidada al asignar jugadores, al solicitar actualizacion y al cambiar de contexto; no se comparten datos entre perfiles. Sin cambios de backend, RPC ni politicas de acceso.
- Pendiente smoke real DEVELOP con Club/Entrenador y verificacion de comportamiento/permisos.

## V96.6.58 - BIGBANG-01 Fichas, Plantillas e Historico
- Fichas operativas: tramitacion, pendientes, pago, RRMM y filtros por equipo, estado y categoria.
- Estructura: tercera pestaña de plantilla con altas sin equipo mediante RPC atomica 112, revision e idempotencia; reasignaciones existentes siguen en ficha.
- Entrenador: Mis plantillas con alcance por equipos asignados y acceso a resultados RFFM, sin economia ni datos clinicos.
- Historico: consulta de jugadores inactivos e inscripciones pasadas.
- Guardrails: capacidades activas, RLS/RPC existentes y validacion antes de DEMO.

# V96.6.57 - PERF-01A: trazas opt-in de fases de Fichas (DEVELOP)

- Instrumentacion exclusivamente de diagnostico: activar con `?perf01a_trace=1` en DEVELOP; combinar con `?fichas_fast=1&perf01a_trace=1` para la ruta rapida, siempre bajo las capacidades vigentes.
- Mensajes de consola `[PERF01A-TRACE]` con tiempo incremental y acumulado por etapa: legacy (consultas por grupo y preparacion), fast (RPC participacion, relaciones y modelo), render (espera de carga, filtrado, tabla DOM, KPI y dos fotogramas de pintura). No se vuelcan datos personales, IDs, JWT ni payloads.
- Las fases no son duraciones puras de red: incluyen procesamiento y esperas entre checkpoints, y no deben sumarse al temporizador anterior `[PERF01A] fichas-load ms` que permanece intacto. Los dos fotogramas son aproximacion del pintado, no metrica de interactividad.
- No se agregan consultas ni se modifican RPC, RLS, capacidades, orden/filtros, rutas de carga, datos persistentes o acciones del usuario. Preview rapido continua OFF por defecto; no habilitar en otros entornos.
- BASE: fotografia DEVELOP 96.6.56, commit `19dd699`. Solo validaciones estaticas locales; falta comprobar trazas y equivalencia real en navegador, permisos, cambios de perfil, QA y tiempos comparables. PERF-01B permanece en observacion.

# V96.6.49 - PERF-01A: equivalencia docsLabel del detalle (DEVELOP)

- V141 en V96.6.48 (Club 2026/2027) PASS_LIST_EQUIVALENCE: 386/386 fichas, 1.470/1.470 requisitos efectivos, 72 casos de filtros, 0 diferencias; tiempo hasta tabla 4.806 ms, una muestra, sin declararlo mejora estable.
- V142 en V96.6.48: DIFFERENCES_DETAIL en dos de seis muestras, ambas solo `docsLabel`. La ruta heredada devolvia `En revisión` y el helper `fichasDocsLabel` del preview `En revision`. Los datos/documentos/representaciones/economia/fechas restantes de esas muestras coincidieron; categorias no representadas en dataset NO TESTED.
- Correccion MINIMA: utilizar exactamente `En revisión` en el helper de la ruta ligera, sin modificar estados de BBDD, tratamiento de requisitos, consultas ni controles de autorizacion.
- PREVIEW OFF por defecto, limitado a DEVELOP con capacidades efectivas. Backend 111, RLS, Edge Functions, SQL, workflows y TEST/DEMO intactos.
- GATE SIGUIENTE: ejecutar V143, repeticion de V142 ajustada a 96.6.49, y exigir `PASS_DETAIL_EQUIVALENCE_SAMPLED` en las seis muestras disponibles; despues validar ediciones sin guardar, cambio de perfil, concurrencia y QUAL-02/03 antes de cualquier promocion. No equiparar 6 muestras a cobertura completa.

# V96.6.48 - PERF-01A: FICHAS-LISTA-01 preview aislado (DEVELOP)

- V140R en V96.6.47 (Club 2026/2027) fue PASS: 386/386 fichas, 1550 requisitos brutos, 1470/1470 efectivos, 0 diferencias, 72 casos de filtros. Lectura candidata 3649 ms; no equivale aun a tiempo de render integrado.
- Preview desactivado por defecto. Activar solo en DEVELOP con `window.YEBENES_FICHAS_FAST_PREVIEW=true` desde la consola y volver a abrir Fichas. Se desactiva al recargar la pagina y nunca se persiste.
- Lista independiente por concesion JWT y capacidades efectivas: RPC 111 y lecturas paralelas necesarias para indicadores, estados, filtros y orden deportivo; requisitos federativos paginados completos, sin limite truncado.
- `remoteClubPlayers` conserva su contrato heredado para los demas consumidores. La ficha completa de un jugador se obtiene a demanda al abrir su fila; los controles de edicion utilizan el detalle efimero autorizado. Sin duplicar el HTML de filtros/listado ni alterar la ventana canonica.
- Protecciones: contexto de identidad, concesion, temporada, version/fecha y seriales; publ. atomica; no reemplazar modal con ediciones pendientes; sin caché persistente ni fallback local.
- Alcance FRONT only: app.js, index.html, version.json, sw.js y README.md. Sin SQL, RLS, Edge, workflows ni promocion.
- GATES PENDIENTES: smoke real DEVELOP Club (listado/modal/ediciones/cambio perfil), prueba multiusuario, medicion end-to-end, QUAL-02/03 y DRY_RUN; no se declara PASS de esas pruebas.

# V96.6.47 — PERF-01A: corrección de integridad de requisitos federativos (snapshot de Fichas y Familia)

- Corrige la lectura truncada de `requisitos_federativos_inscripcion`: en DEVELOP V96.6.46 solo se veían 951 de 1.470 requisitos efectivos, afectando al progreso documental de 137 jugadores (diagnóstico V136, temporada 2026/2027).
- Incorpora lectura completa por grupos de hasta 100 inscripciones, con peticiones concurrentes, cuenta exacta, paginación si una partición supera 500 filas, detección de respuestas parciales y duplicados y orden determinista por `created_at,id`.
- Reutiliza el lector en Fichas y Familia; mantiene inalterados los cálculos, permisos, pantallas, filtros, formularios, RPC backend 111 y workflows. El snapshot de Fichas se publica solo después de comprobar la integridad de la lectura; un fallo no se interpreta como una lista vacía.
- No activa todavía el preview rápido de Fichas ni el de RRMM. Esta intervención corrige integridad; el rendimiento global de Fichas sigue pendiente de modernizar y medir.
- PRUEBA OBLIGATORIA en DEVELOP tras auto-preview: repetir V136 con Club y esperar 1.550 requisitos brutos, 1.470 efectivos, 0 faltantes, 0 discrepancias de progreso; revisar Fichas/Familia y comparar las mediciones de carga. Esas cifras son referencias del corte observado, no constantes de código.
- No altera SQL, Edge Functions, RLS ni YAML. No promocionar a TEST/DEMO sin QUAL-01/02/03 y pruebas reales de integridad, filtros y autorización.

# V96.6.46 — PERF-01A: detalle RRMM independiente y guardas de selección

- El listado rápido RRMM de DEVELOP conserva el preview desactivado por defecto.
- Abrir una ficha RRMM ya no invoca `loadRemoteClubData()`: lee únicamente los reconocimientos y citas del jugador seleccionado, y las notificaciones de la cita vigente cuando procede.
- Respuesta inmediata al clic (`Abriendo ficha…`) e invalidación de aperturas obsoletas por clic nuevo, filtro, paginación, cambio de vista o cambio de perfil.
- Se preservan el modal, históricos, gestión de citas, escritura médica y autorización vigente; los perfiles Entrenador mantienen la ruta anterior.
- No se cambia backend 111, RLS, migraciones, Edge Functions, workflows ni el orden deportivo de V96.6.45.
- Pendiente de comprobación en DEVELOP: equivalencia de detalles y guardado, cancelación de clics obsoletos, rendimiento y validación de CI.

# V96.6.45 - PERF-01A: orden deportivo comun en Fichas y RRMM

- Fichas y RRMM (ruta heredada y preview rapido) se ordenan antes de paginar por la misma jerarquia que Resultados RFFM: AFICIONADO, JUVENIL, CADETE, INFANTIL, ALEVÍN, BENJAMÍN, PREBENJAMÍN, DEBUTANTE, VETERANOS; dentro de cada categoria, equipo alfabetico; dentro de cada equipo, nombre y apellidos en castellano. Jugadores inscritos sin equipo, al final de su categoria. La ordenacion tiene desempate estable por identificador.
- Centraliza la normalizacion de categorias con Resultados sin cambiar su clasificacion ni los datos persistidos. Los filtros y recuentos se mantienen; solo se ordenan las filas de presentacion, antes de paginar.
- La lectura ligera de RRMM incorpora `equipo_nombre` ya devuelto por backend 111 (sin peticiones nuevas) y conserva el preview desactivado por defecto. Sin modificaciones de SQL, RLS, workflows ni Edge Functions.
- Pendiente de validar en DEVELOP: orden visual con categorias/equipos, equivalencia entre RRMM antiguo y rapido, filtros, paginacion, modal, perfiles y mejora de rendimiento. No promocionar antes de los controles de calidad y las regresiones.

# V96.6.44 - PERF-01A: RRMM listado independiente en preview seguro (DEVELOP)

- Se incorpora la lectura independiente de RRMM para Club/Administrador autorizado: participacion_autorizada_v1 (backend 111), reconocimientos (solo fechas) y citas programadas (campos de lista). No carga inicialmente los dominios federativo/economico/documental.
- **La nueva ruta esta DESACTIVADA por defecto**, incluso en DEVELOP. Para la prueba controlada, activar temporalmente en consola `window.YEBENES_RRMM_FAST_PREVIEW=true` y volver a abrir RRMM. Se desactiva al recargar la pagina; nunca se persiste el flag.
- Los modales y operaciones historicas conservan el cargador completo, bajo demanda al abrir una fila de la ruta nueva. Entrenadores siguen sin acceso a datos clinicos por esta ruta; AUTH-01C permanece como contrato independiente.
- La lectura medica mantiene identidad, temporada, concesion del perfil, seriales y publicacion atomica, sin alterar remoteClubPlayers ni las migraciones existentes.
- **Pendiente de validacion en DEVELOP**: igualdad de IDs, orden, indicadores, filtros, modal, cambios de perfil, actualizaciones entre usuarios y latencia. No promocionar ni habilitar por defecto hasta superar los gates.
- HEAD de partida: develop 1a26c0e. Solo cambian app.js, index.html, version.json, sw.js y README.md; sin cambios en workflow, SQL o RLS.

# V96.6.43 - PERF-01A: aislar relaciones opcionales de snapshot

- Extrae la resolución de relaciones económicas y Cluber del callback de ensamblado.
- Conserva índices Map, permisos, consultas, orden y semántica de registros.
- Pendiente QUAL-01/02, validación funcional y medición real en DEVELOP; no promocionar.

# V96.6.43 - PERF-01A: extraccion de indices temporales y reduccion de complejidad

- Extrae la preparacion de indices Map a `buildRemoteClubSnapshotIndexes` sin cambiar consultas, RBAC ni orden de seleccion.
- Corrige la regresion ciclomática detectada en V96.6.41; pendiente de certificacion QUAL-01/02 en DEVELOP.
- Conserva el ensamblado de datos y el alcance funcional de la fase A.

# V96.6.41 - Coordinacion conservadora de cargas de fichas (PERF-01)

- Coalescencia de consultas equivalentes en curso para el mismo contexto de identidad, perfil y temporada.
- Publicacion atomica de datos de jugadores, RRMM y configuracion economica al completar las consultas, evitando vaciar el listado antes de tiempo.
- Rechazo de resultados obsoletos tras cambiar el contexto y proteccion del renderizado contra cambios de perfil durante esperas asincronas.
- Sin cambios en consultas SQL, RBAC, backend, reglas de negocio ni mecanismos de actualizacion.
- Requiere regresion de cargas, guardados, cambio de perfil y restauracion en DEVELOP antes de promocion.

# V96.6.39 - Retirada de instrumentacion temporal PERF-01

- Se retira exclusivamente el diagnostico opt-in de V96.6.38 (eventos, listener y reporte de rendimiento).
- Se mantienen intactos los flujos funcionales de V96.6.37: ModalUI Mi cuenta y retirada de RPC legacy de mayoria de edad.
- PERF-01A (tiempo de carga) sigue pendiente; PERF-01B (interactividad tras actualizar) permanece en observacion.
- Frontend only; sin cambios de backend, RBAC, SQL, Edge Functions ni logica de actualizacion.

# V96.6.38 - PERF-01: instrumentacion temporal de interactividad

- FRONT-only: mediciones opt-in en memoria de restauracion, renderizado, capa de carga, navegacion y primeros clics.
- Activacion antes de actualizar: `sessionStorage.setItem('yebenes-perf-diagnostic','1')` en Console; consultar `window.yebenesPerfReport()` tras la actualizacion.
- No registra nombres, identificadores de personas, credenciales ni contenidos de fichas. No usa telemetria remota ni persiste trazas.
- Sin cambios en comportamiento de clics, proteccion de sesion, deteccion de version, cache, CSS, backend ni RBAC.
- Instrumentacion temporal para diagnostico en DEVELOP; no promocionar sin revision y retirada/decision explicita.

# V96.6.37 - ModalUI Mi cuenta + retirada de RPC legacy de mayoria de edad

- FRONT-only: Mi cuenta adopta la shell ModalUI, preservando los nodos de perfil, disponibilidad, seguridad, formularios y handlers.
- API-403-01: eliminadas llamadas del navegador a procesar_preparacion_mayoria_edad y procesar_mayorias_edad. Su ejecucion corresponde al mantenimiento programado del servidor.
- No se cambian permisos, RLS, RBAC, SQL, Edge Functions ni la programacion del mantenimiento.
- Version PATCH canonica 96.6.37. Pendiente smoke funcional en DEVELOP; no promocionar aun.

# V96.6.36 - UX-MODAL-04B: retorno fluido Persona > Entrenador

- Se mantiene abierta la ficha de Persona debajo de la ficha de Entrenador utilizando los dialogos nativos ya existentes.
- Al cerrar Entrenador con X, Cancelar o Escape, reaparece inmediatamente Persona > Relaciones, sin volver al listado ni recargar Persona.
- Se conserva la apertura directa desde Cuerpo tecnico; sin cambios en backend, RBAC, CSS ni mecanismo de actualizacion.
- Versionado PATCH canonico 96.6.36. Pendiente validacion funcional en DEVELOP antes de promocion.

# V96.6.35 - UX-MODAL-04: retorno al contexto Persona > Relaciones

- Al cerrar mediante X, Cancelar o Escape una ficha de entrenador abierta desde Persona > Relaciones, se restaura esa Persona en Relaciones.
- Apertura directa desde Cuerpo técnico y flujo de guardado conservan su navegación previa.
- Solo FRONT; sin cambios de backend, RBAC ni lógica de actualización de caché.
- Versionado PATCH canónico 96.6.35.

# V96.6.34 - UX-MODAL-03: administración de persona en ModalUI canónica

- FRONT-only: migración estructural de la ficha completa de Persona a ModalUI.mount.
- Conserva Identidad, Acceso y roles, Relaciones, formularios, botones, IDs y navegación a Entrenador.
- Cabecera y pestañas fuera del scroll; cuerpo desplazable y footer Cerrar.
- Versionado PATCH canónico 96.6.34. Sin cambios de backend, RBAC o sistema de caché.
- PERF-01 permanece pendiente de medición; sin optimizaciones especulativas.
- Pendiente validación funcional y responsive en DEVELOP. No promocionar todavía.

# V96.6.33 - UX-MODAL-02: prioridad de Escape sobre menu lateral

- Cuando existe un dialogo abierto, Escape no cierra adicionalmente el menu lateral. El dialogo conserva su cierre nativo/canonico.
- Cambio funcional limitado al manejador existente de Escape en app.js. Sin nuevos listeners ni modificaciones de permisos, backend o reglas de negocio.
- Incremento PATCH canonico a 96.6.33, sin sufijos adicionales.

# V96.6.32 - UX-MODAL-01: ficha completa de entrenador en ModalUI canonica

- FRONT-only: composicion de la ficha de entrenador sobre ModalUI.mount, manteniendo los controles de negocio y las siete pestanas.
- Scroll exclusivo del cuerpo, cabecera/pestanas y footer fuera del scroll.
- Versionado PATCH canonico 96.6.32; se normalizan las referencias de recursos al numero oficial, sin sufijos de revision.
- Sin modificaciones de backend, Edge Functions, capacidades RBAC ni reglas de negocio.
- Pendiente smoke funcional en DEVELOP antes de promocion.

# V96.6.31 - UX-ECO-01: ajuste visual revisado (r2)

- En el caso sin pagos, el titulo es «Sin pagos» y se mantiene la etiqueta amarilla «Pendiente».
- Se preservan las etiquetas en pago parcial, fraccionamiento validado y pagado.
- Esta revision sustituye el parche inicial V96.6.31 antes de promocion a TEST.

# V96.6.31 - UX-ECO-01: resumen economico sin estado duplicado

- El estado pendiente se muestra una sola vez en la cabecera del resumen economico del jugador.
- El importe se presenta como cantidad por abonar; se conservan las cifras y reglas de negocio.
- Cambio exclusivamente frontend, sin alterar capacidades RBAC, backend ni Edge Functions.

# V96.6.30 - Ficha de jugador migrada a ModalUI canónica

- Usa capacidades `economy.*` en las superficies económicas existentes.
- Muestra saldo pendiente explícito en la ficha económica.
- Reutiliza AppConfirm para feedback y confirmaciones económicas.
- Mantiene la ficha de jugador legacy fuera de este corte; su migración integral a ModalUI queda separada.

# V96.6.28 - Corrige autorrecursión de FeedbackUI y refuerza guardrail

- FeedbackUI posee la implementación base de StatusPanel; ModalUI.setStatus delega unidireccionalmente.
- El guardrail falla ante autorrecursión de FeedbackUI o delegación invertida.
- Sin cambios backend.

# V96.6.26 - FeedbackUI global reutilizable y confirmación de guardado de entrenador

- Frontend-only sobre backend 102; parte de la baseline V96.6.8 validada en DEVELOP.
- Carga de contexto de entrenadores deja de autorizar por la union de roles y se habilita por capacidades efectivas del perfil activo.
- Selector de temporada operativa usa `structure.manage`.
- Gestión de requisitos federativos, workflow, asignación de equipo, baja/reactivación y bloque económico actual usan `players.manage`.
- Gestión de citas/RRMM y lectura de notificaciones asociadas usan `medical.manage`.
- `loadRemoteClubData()` deja de tener whitelist `admin/club/coach` y entra por capacidades `players.*` / `medical.*`.
- Se mantienen los usos de rol que expresan identidad, contexto o presentación (familia/jugador/entrenador), no autorización.
- Plantillas sigue bloqueada hasta superar el gate completo de Fase 2.

# V96.6.7 - Clear scoped UI before identity/profile render

- PATCH frontend-only sobre backend 102.
- Vacía sincrónicamente Fichas, RRMM y Resultados al cambiar identidad o perfil.
- RRMM ya no puede pintar temporalmente el dataset del contexto anterior mientras carga el nuevo scope.
- Mantiene intacta la resolución RBAC all vs assigned de V96.6.6 y la invalidación de cargas asíncronas.

# V96.6.6 - Invalidate stale profile-scoped loads

## V96.6.6 - Invalidate stale profile-scoped loads
- Invalida cargas de Fichas iniciadas bajo un perfil anterior al cambiar de perfil.
- Evita que una respuesta Club en vuelo repueble Fichas después de seleccionar Entrenador.
- Mantiene el scope de Entrenador por asignaciones vigentes; no convierte contexto en autorización por rol.
- Backend permanece en 102.

# V96.6.6 - Fix Structure RBAC render regression


## V96.6.6 - Fix Structure RBAC render regression

- Fixes a V96.6.3 frontend regression in `renderStructure()`: a local variable named `can` shadowed the global RBAC `can()` helper and aborted rendering before seasons/teams were populated.
- Renames the local state to `canManageStructure`; authorization remains derived from `structure.manage`.
- No backend change; backend remains 102.

## V96.6.3 - RBAC phase 2.1 common authorization guards

- Frontend-only convergence of clear historical authorization guards to effective database capabilities.
- Sponsors use `sponsors.manage`; People/access mutations use `people.manage`; Coaches management uses `coaches.manage`; Structure/team/season management uses `structure.manage`.
- Role names remain only where they express identity, context, presentation or routing; they are not used by this patch to grant the migrated operations.
- No backend migration: capability catalog/matrix remains backend 102. Plantillas remains blocked until the Phase 2 gate is complete.

- Centralizes persona_roles temporal validity: NULL fecha_desde = no lower bound; NULL fecha_hasta = no upper bound.
- RBAC mis_capacidades()/has_capability() consume the canonical rule.
- Does not rewrite historical role dates or seeds.
- Backend 102; frontend version bump only for release baseline/cache coherence.

# V96.5.0 - Capability-based authorization

## V96.5.0 - Capability-based authorization (backend 101)

- Supabase becomes the canonical source of application capabilities through RBAC role-to-capability mappings.
- The frontend builds navigation and enables actions from effective capabilities of the active profile, not role-name literals.
- RFFM backend authorization starts consuming the same capability matrix.
- Existing RLS remains in place and will migrate incrementally to capabilities to minimize release risk.
- Establishes `teams.roster.read_assigned` as the authorization basis for the upcoming Coach Plantillas experience.


- Coach menu is limited to Fichas, RRMM, Resultados and Perfil until Plantillas replaces the coach-facing Fichas/Resultados experience.
- Identity/profile changes immediately clear player KPIs, filters, pagination and prior rows before asynchronous authorized data loads.
- No backend or schema changes.

# V96.4.29 - Resultados RFFM para Entrenador

- Reutiliza la vista persistente de Resultados RFFM para el perfil Entrenador, limitada a sus asignaciones activas de la temporada de contexto.
- El entrenador puede actualizar individualmente sus equipos o usar `Actualizar mis equipos`; los snapshots son los mismos que consume Club/Admin.
- La migración 100 amplía RLS de snapshots/estado únicamente a equipos asignados al entrenador y añade autorización canónica por equipo.
- `rffm-resultados` valida autorización antes de consultar con service role; `validate` sigue reservado a Club/Admin.
- No crea tablas de resultados nuevas ni duplica cachés; 098/099 siguen siendo la fuente única.
- Mantiene V96.4.25-27: lazy loading, aislamiento de sesión por entorno y corrección del bucle cross-tab.

# V96.4.27 - Corte de bucle cross-tab de diagnóstico

- Reduce la huella inicial por pestaña: Club/Admin ya no precargan Entrenadores ni Personas durante el bootstrap.
- `showApp` deja de renderizar/cargar RRMM, Entrenadores, Estructura y Patrocinadores cuando sus vistas están ocultas.
- Cada dominio pesado se carga al entrar en su vista; el perfil Entrenador conserva la carga inicial de asignaciones necesaria para limitar sus jugadores.
- Mantiene íntegros V96.4.24, snapshots RFFM 098 y actualización general 099.

- Añade migración 098 con snapshots JSONB RFFM deduplicados por hash y estado de última consulta.
- La Edge Function `rffm-resultados` persiste la última fotografía válida sin acoplar el esquema relacional a clasificación/partidos/goleadores.
- Resultados pasa a ser una opción propia del menú para Club/Admin; la configuración RFFM permanece dentro de Estructura > Equipo.
- La vista abre con el último snapshot guardado, muestra cuándo se actualizó y conserva el último dato válido si una recarga falla.

# V96.4.12 - RFFM federation hierarchy, scorers and branded ResultsView

- Federation category order from Aficionado down to Debutante, with Veteranos last.
- Internal team name plus official RFFM team/competition identity.
- Top-3 RFFM scorers when published, with conservative roster photo matching and generic fallback.
- Club watermark in ResultsView and every printed category page.
- PDF page break after each category.
- ModalUI canonical shell remains unchanged.

# V96.4.11 - ModalUI canonical shell

- ModalUI now owns the complete modal anatomy: header, single scrolling body and persistent actions footer.
- Features provide content and action declarations instead of hand-building modal chrome.
- RFFM Results is the first full consumer of the canonical shell; its Refresh all and Export PDF actions cannot be omitted by feature markup.
- X and Escape converge on ModalUI.close(); closed dialogs remain governed by native <dialog> visibility.
- Legacy enhance() remains temporarily for existing windows; new windows must use ModalUI.mount().

# V96.4.10 - Resultados RFFM agrupados, refresco secuencial y PDF

- Resultados del club se agrupa por categoría interna, integrando masculino y femenino en la misma sección.
- `Actualizar todos` consulta equipos secuencialmente; mientras está activo deshabilita refrescos individuales y muestra progreso.
- El refresco individual se mantiene por equipo cuando no hay actualización global en curso.
- Exportar PDF reutiliza los datos ya cargados, incorpora escudos devueltos por RFFM y maqueta un informe de impresión inspirado en la herramienta Python histórica.
- RESET TEST-S retira de forma explícita el fixture histórico `ECONOMIA 067 C / E067C`; el escenario ECONOMIA ya no lo recrea.

### V96.4.9 — Resultados RFFM sobre ModalUI y TEST-S sin equipo ECONOMIA 067 C

- Migra `Resultados del club` a la familia `ModalUI`: cabecera común, body como único scroll y acciones en footer.
- Cada tarjeta de equipo incorpora `Actualizar`; permite reintentar una sola consulta RFFM sin refrescar todo el club.
- `Actualizar todos` limita la concurrencia a 3 equipos y muestra progreso, evitando la ráfaga simultánea de todas las integraciones.
- TEST-S ECONOMIA deja de crear el equipo auxiliar `ECONOMIA 067 C / E067C`: el caso 067 reutiliza dos equipos canónicos de la misma categoría para validar el cambio de cuota.
- No modifica Edge Function, backend productivo ni mappings RFFM 2026/27.

### V96.4.7 — ModalUI busy conserva los datos del formulario

- Corrige la regresión detectada en V96.4.6 al Guardar/Probar RFFM: el estado `busy` ya no deshabilita `input`, `select` ni `textarea` antes de construir `FormData`.
- `ModalUI.setBusy()` continúa bloqueando botones para impedir doble clic y conserva/restaura su estado previo.
- No modifica backend, contratos, Edge Function RFFM ni la geometría viewport-safe de V96.4.6.
- Se mantiene la regla permanente: un `<dialog>` cerrado nunca puede hacerse visible por CSS; ModalUI solo maqueta `.app-modal[open]`.

### V96.4.6 — Estructura unificada y RFFM en la ficha del equipo

- Elimina el segundo listado permanente de equipos RFFM en Estructura.
- Añade estado RFFM al listado canónico de equipos.
- La ficha del equipo incorpora pestañas `Configuración del club` y `Federación · RFFM`.
- La pestaña RFFM permite guardar, probar conexión y consultar resultados del equipo.
- `Resultados RFFM` abre la visión agregada del club y mantiene la exportación PDF.
- No modifica 095, 096, la Edge Function `rffm-resultados` ni el workflow de despliegue corregido.

### V96.4.1 — Configuración de artículos/packs, proveedores, pedidos y recepciones

- Nueva Configuración de Equipaciones: Artículos, Packs, Proveedores, Marcas y Tallajes.
- Los artículos son referencias físicas/comerciales reutilizables entre temporadas, con marca, modelo/colección, referencia de fabricante opcional y sistema de tallaje.
- Los packs se configuran libremente por temporada y seleccionan referencias de artículo existentes; no existe una lista fija de prendas.
- Gestión activa/inactiva de proveedores y marcas, con proveedor habilitado/principal por temporada.
- Alta trazable de stock ya existente con origen, vigencia, marca y proveedor opcional; las tallas proceden del catálogo 095 del artículo.
- Nuevo pedido desde demanda/compra sugerida únicamente para artículos configurados en packs activos, con edición de borrador y líneas manuales/personalizadas.
- Cursado de pedido y recepciones parciales con cantidades recibidas/aceptadas e incidencias.
- Carga diferida de configuración, catálogos y detalle de pedidos para no ampliar innecesariamente la carga inicial del módulo.

### V96.3.2 — Preparación desde demanda operativa 084
- Preparación deja de construirse solo desde `equipacion_asignaciones`: usa `equipacion_estado_operativo` como universo operativo y muestra también demanda aún no materializada (`disponible`, `pedido_proveedor`, `pendiente_compra`).
- Backend 086 materializa de forma controlada las asignaciones faltantes y compone atómicamente esa materialización con 085 para preparación FIFO. Si falla una prenda, se revierte también la materialización de la selección.
- La entrega directa desde Preparación se conserva también para demanda aún no materializada, reutilizando la semántica de desplazamiento de 079.
- 084 sigue siendo proyección read-only; 085 no cambia y continúa siendo la primitiva de preparación múltiple atómica de asignaciones existentes.

### V96.3.0 — Flujo operativo Preparación → Entregas
- **V96.3.0**: Reparto evoluciona a dos colas internas, `Preparación` y `Entregas`, sobre el mismo render jugador → pack → prenda.
- **Preparación** mantiene packs no completamente preparados, incluidos parciales; permite preparar selección/pack mediante la RPC atómica 085 y conserva entrega directa excepcional.
- **Entregas** muestra únicamente packs completos con todas sus prendas preparadas y físicamente comprometidas para la persona; la entrega sigue usando 082/083.
- Un desplazamiento de stock comprometido advierte expresamente que la persona afectada volverá a Preparación hasta disponer de reposición.
- Sin cambios de negocio en 073–085 ni nuevas migraciones; frontend visible **V96.3.0**.

### V96.2.1 — Identidad visual y UX de Reparto
- **V96.2.1**: incorpora como fondo ambiental muy sutil la textura/escudo del club, preservando contraste y reduciendo su presencia en móvil.
- **V96.2.1**: Reparto sustituye el `confirm()` nativo de entrega por un modal propio reutilizable que conserva advertencias de deuda y desplazamiento de preparaciones.
- **V96.2.1**: la columna `Cobertura` pasa a `Disponibilidad` y explicita stock preparado, libre y pendiente de proveedor con terminología más comprensible.
- Sin cambios de negocio ni backend: se mantiene el baseline validado hasta migración 084.

### V96.1.4 — Pulido del contexto global de temporada (062A)
- **V96.1.4**: la cabecera evita duplicar el estado de temporada: el selector muestra el nombre y el badge contiguo muestra Planificación/Vigente/En proceso de cierre/Cerrada.
- **V96.1.4**: Estructura unifica la terminología de la temporada real usando `Vigente` en lugar de `Actual`, manteniendo separado `En uso` para la temporada de trabajo.

### V95.3.13 — Contexto global de temporada (062A)
- **V95.3.13**: Club y Administrador disponen de un selector global y persistente de temporada de trabajo integrado en la cabecera.
- **V95.3.13**: `dbActiveSeason()` conserva la temporada vigente y `dbContextSeason()` representa la temporada seleccionada para gestión.
- **V95.3.13**: Estructura es la primera pantalla migrada al contexto: equipos y configuración económica de equipo se filtran por la temporada seleccionada.
- **V95.3.13**: El estado Planificación/Vigente/En proceso de cierre/Cerrada se muestra de forma explícita; el resto de dominios continúa temporalmente anclado a la vigente.

### V95.3.12 — Equipaciones alineada con el patrón visual y el modelo operativo
- **V95.3.12**: Equipaciones reutiliza el componente común `entity-tabs/entity-tab`, con la misma navegación, activo corporativo y scroll responsive que Personas y Entrenadores.
- **V95.3.12**: `Equipación y tallas` separa validación de temporada, pendiente de tallas y necesidad confirmada; una persona no genera demanda hasta confirmar tallas/equipación.
- **V95.3.12**: `Stock` muestra lotes con proveedor, origen y vigencia para distinguir stock actual, histórico reutilizable y no válido.
- **V95.3.12**: `Reparto y entregas` se agrupa por persona/pack y muestra entregas completas o parciales por prenda, manteniendo dorsal como dato de partido y no como pestaña independiente.
- **V95.3.12**: Resumen e indicadores adoptan la nueva semántica de personas por confirmar, demanda confirmada, packs parciales y stock histórico válido.

### V95.3.11 — Actualización frontend coherente y sin bucles
- **V95.3.11**: Equipaciones carga `equipacion_articulos` como catálogo maestro activo, sin filtrar por `temporada_id` (columna inexistente); se mantienen los filtros de temporada en las tablas operativas.
- **V95.3.11**: elimina Dorsales como pestaña independiente e integra el dorsal en Reparto y entregas; las asignaciones/entregas se cargan acotadas a las necesidades de la temporada activa.
- **V95.3.11**: la subpestaña de Equipaciones se persiste de forma independiente y se restaura tras actualización/recarga; listados de necesidades, stock, pedidos y dorsales usan orden estable.
- **V95.3.11**: restaura automáticamente Equipaciones y su pestaña tras recarga/cambio de versión; Reparto y entregas muestra asignaciones y entregas reales del backend.
- Corrige la publicación incompleta de V95.3.6: `version.json` avanzó, pero `APP_VERSION` e `index.html` seguían en V95.3.5.
- Alinea `APP_VERSION`, `YEBENES_APP_VERSION`, recursos versionados de `index.html`, `sw.js` y `version.json` en V95.3.11.
- Mantiene la corrección de Equipaciones de V95.3.6: uso del UUID real de la temporada activa de Supabase.
- Refuerza `validate-frontend-version.sh` para bloquear futuras publicaciones con versiones internas incoherentes.

# V95.2.15 — Navegación lateral responsive y preview automático de DEVELOP

### V95.3.6 — Equipaciones usa la temporada activa real de Supabase
- La carga del módulo **Equipaciones** deja de utilizar el identificador legacy `s-2026` y resuelve la temporada mediante `dbActiveSeason().id`.
- Todas las consultas del módulo (Resumen, Necesidades y tallas, Stock, Pedidos, Reparto y entregas y Dorsales) reciben así el UUID real de `temporadas.id`.
- Corrige el error `invalid input syntax for type uuid: "s-2026"` detectado al validar el escenario sintético EQUIPACIONES en DEVELOP.
- No modifica el modelo de datos ni los workflows; es una corrección exclusivamente frontend.

### V95.3.5 — Inicialización de Equipaciones desde la navegación
- La carga de Equipaciones deja de depender de un listener secundario del botón del menú.
- `setView('equipmentView')` inicia directamente `loadEquipmentData()`, de modo que cualquier entrada real a la pantalla dispara la consulta.
- Se conserva el control de estados de V95.3.4: cargando, cargado, vacío, error y reintento.
- El placeholder HTML deja de afirmar que existe una carga en curso antes de que JavaScript haya iniciado la consulta.
- No se modifica backend ni el modelo de datos.


### V95.3.4 — Carga determinista de Equipaciones
- La entrada al módulo inicia siempre la consulta y renderiza automáticamente `Resumen` al completarse.
- Se diferencian estados de carga, datos vacíos y error; el módulo ya no puede quedar indefinidamente mostrando `Cargando equipaciones…`.
- Se añade límite defensivo de espera y acción `Reintentar` cuando la consulta falla.
- Tras una carga correcta se restablece `Resumen` como pestaña activa y se actualizan automáticamente sus indicadores.
- No se modifica el modelo de datos ni el backend.


### V95.3.3 — Equipaciones: necesidades y datos legibles
- La versión global se alinea por delante de las migraciones internas 95.3.0/95.3.1/95.3.2.
- `Necesidades y tallas` pasa de placeholder a tabla real con persona, faceta, modalidad/pack, talla general, excepciones y estado.
- Stock cruza artículos y compra sugerida para mostrar nombres y falta por comprar.
- Dorsales resuelve equipo y jugador y mantiene el dorsal como elemento visual destacado.
- Pedidos amplía la información operativa disponible sin asumir un único pedido activo.
- No se modifica backend en esta iteración.


### V95.3.0 — Equipaciones: primera interfaz de gestión
- Se incorpora **Equipaciones** al menú exclusivamente para perfiles Administrador y Club.
- Primera pantalla conectada al backend 051–053 con indicadores de necesidades, pendientes, stock disponible y compra sugerida.
- Navegación interna preparada para Necesidades y tallas, Stock, Pedidos, Reparto/entregas y Dorsales.
- Stock, pedidos y dorsales disponen de primeras vistas de lectura sobre datos reales.
- La estética se mantiene provisionalmente sobre la línea actual mientras el club decide entre las propuestas visuales presentadas.
- La ficha deportiva de jugador/entrenador queda planificada para reutilizar la fotografía documental existente en Supabase, con avatar genérico cuando no exista, y dorsal destacado tras su asignación/entrega.


### V95.2.24 — Área de trabajo adaptable en escritorio
- El drawer flotante deja un margen superior visible para que sus cuatro esquinas redondeadas se perciban claramente.
- El área principal deja de conservar el ancho estrecho histórico y aprovecha el espacio horizontal disponible en monitores de escritorio.
- Con el menú abierto o fijado, el contenido se recalcula sobre el ancho restante en lugar de dejar una gran zona vacía a la derecha.
- Se mantienen límites máximos para evitar una expansión excesiva en pantallas ultrapanorámicas.
- El cambio prepara una superficie de trabajo más adecuada para tablas, filtros y el futuro módulo de Equipaciones sin modificar el comportamiento de navegación validado en V95.2.23.


### V95.2.23 — Navegación contextual del menú
- Al entrar en una sección desde el menú principal, la vista se posiciona en la parte superior de la pantalla para mostrar su cabecera completa.
- La paginación y los controles internos de los listados mantienen su comportamiento de scroll orientado al listado.
- En escritorio, seleccionar una opción mantiene abierto el menú para facilitar navegación consecutiva entre módulos.
- En móvil/tablet, seleccionar una opción sigue cerrando el drawer para recuperar el espacio de pantalla.
- La chincheta continúa controlando la persistencia del menú abierto entre recargas.


### V95.2.22 — Recuperación estable del drawer
- Se parte de V95.2.20, última versión verificada con recuperación de sesión correcta.
- La estructura redondeada del drawer se implementa únicamente mediante HTML/CSS.
- `app.js` conserva intacta la lógica funcional de V95.2.20, salvo el identificador de versión; no se modifica autenticación, recuperación de sesión ni registro de eventos.
- El contenedor interior controla fondo, borde, sombra y las cuatro esquinas; la lista de navegación controla su propio scroll.
- V95.2.21 queda descartada por regresión durante la recuperación de sesión.


### V95.2.20 — Cierre técnico del drawer
- El panel de escritorio queda separado del borde superior y recortado como un rectángulo flotante con las cuatro esquinas redondeadas.
- El scroll se limita al contenido de navegación para no interferir con el radio superior de la cabecera.
- El botón `☰` queda oculto siempre que el drawer está abierto en escritorio y reaparece al cerrarlo.
- Se mantienen sin cambios la iconografía, colores, escudo ampliado y realineación de cabecera/contenido/pie.


### V95.2.19 — Cierre visual de la navegación
- En escritorio el menú lateral se muestra como panel flotante separado de los bordes y con las cuatro esquinas redondeadas.
- Se mantienen sombra, borde y colores de identidad del club.
- El botón `☰` se oculta mientras el panel está abierto y reaparece al cerrarlo.
- Cabecera, contenido y pie continúan realineándose para no quedar ocultos.
- En móvil se mantiene el comportamiento overlay con las esquinas derechas redondeadas.


### V95.2.18 — Pulido visual y realineación del menú
- Cabecera del drawer rediseñada con identidad visual del club y controles centrados.
- Iconos del menú sustituidos por SVG lineales coherentes.
- Azul, rojo y amarillo del club aplicados a cabecera, selección y estados.
- Escudo ampliado en escritorio.
- En escritorio, abrir el drawer realinea cabecera, contenido y pie; en móvil continúa como overlay.


### V95.2.17 — Cierre y fijación del menú lateral
- La cabecera del drawer se simplifica a **Menú principal**.
- Al cerrar con `✕` un menú fijado, se elimina primero la fijación y reaparece inmediatamente el botón `☰`.
- Se conserva la persistencia al recargar cuando el usuario mantiene el menú fijado.
- En móvil el cierre continúa funcionando sin opción de fijación.


### V95.2.16 — Corrección definitiva del menú lateral
- El menú de gestión se fuerza a disposición vertical, una opción por fila y a ancho completo.
- Se elimina cualquier desplazamiento horizontal heredado de la antigua navegación inferior.
- Se mantiene el drawer responsive, fijación en escritorio, persistencia y cabecera con escudo ampliado.
- El cambio se valida primero mediante preview automático de DEVELOP antes de cualquier promoción a TEST.


- Sustituye para los perfiles de gestión la antigua barra inferior por un menú lateral responsive accesible mediante `☰`; Familia/Jugador conservan su navegación contextual propia.
- En escritorio el menú puede fijarse con `📌`; la preferencia queda guardada localmente en el navegador. En móvil/tablet funciona como drawer superpuesto y se cierra al navegar, tocar fuera, pulsar `✕` o `Esc`.
- Aísla el menú de gestión de los estilos heredados de `bottom-nav`, garantizando una lista estrictamente vertical sin desplazamiento horizontal.
- Integra `☰`, escudo, identidad del club, composición Madrid y acciones en la cabecera; aumenta el escudo autenticado para equilibrarlo visualmente con la identidad de Madrid.
- Mantiene Equipaciones como futuro módulo de gestión exclusivo para Administrador/Club; familias, jugadores y entrenadores solo comunicarán sus tallas/necesidad desde sus contextos correspondientes.
- Añade `DEVELOP_PREVIEW` al orquestador V2.5.2 para publicar DEVELOP sin promover a TEST ni DEMO.
- Automatiza el preview de GitHub Pages ante `push` a `develop` cuando cambian archivos frontend (`index.html`, `app.js`, `styles.css`, `config.js`, `sw.js`, `version.json`, `manifest.webmanifest` o `assets/**`), con validación previa de versión y arquitectura.
- Runtime CI/CD actualizado y validado con Node 24, `actions/checkout@v5`, Ubuntu 26.04 y Actions de Pages compatibles con Node 24.
- Equipaciones backend queda desplegado y certificado en DEVELOP/TEST/DEMO mediante 051 (fundación), 052 (logística) y 053 (recepciones/stock y múltiples pedidos simultáneos).
- TEST y DEMO continúan siendo promociones manuales controladas mediante `DEVELOP_TO_TEST` y `TEST_TO_DEMO`.

# V95.2.13 — Contexto de ficha aislado por cuenta

- Evita que una ficha seleccionada temporalmente se reutilice al entrar con otra cuenta o al cambiar de perfil Familia/Jugador.
- Cada sesión conserva su propia selección temporal y, si no existe, se resuelve con la ficha autorizada de la identidad actual.
- Actualiza los recursos públicos a V95.2.13 para que TEST descargue la corrección publicada. No requiere SQL, Edge Functions ni RESET.

# V95.2.12 — Acciones autenticadas compactas en móvil

- Solo hasta 640 px: reduce los dos controles de cambio de perfil y salida a 36 px, con menor contraste de fondo y separación más contenida.
- Mantiene la cabecera autenticada en dos líneas: identidad del club y acciones arriba; composición Madrid centrada debajo.
- Escritorio, tableta y la cabecera de acceso público quedan sin cambios. No requiere SQL, Edge Functions ni RESET.

# V95.2.11 — Alineación de identidad en escritorio

- Solo desde 1025 px: ancla la composición Madrid al margen derecho de la cabecera pública, equilibrándola con la identidad del club a la izquierda.
- Tablet (hasta 1024 px) conserva el centrado anterior para proteger la separación entre elementos; móvil conserva la composición validada de V95.2.10.
- Mantiene versión global y modo soporte. Estado: pendiente de despliegue y validación visual. No requiere SQL, Edge Functions ni RESET.

# V95.2.10 — Cabecera móvil anclada a los extremos

- Conserva sin cambios la composición aprobada de escritorio y tablet.
- Solo hasta 640 px: mantiene escudo y marca Madrid en la misma fila, anclando la marca al margen derecho y el escudo al izquierdo.
- El nombre y la temporada siguen centrados debajo, sin cambios de tamaño ni altura de las zonas de acceso.
- Mantiene versión global y modo soporte. Estado: pendiente de despliegue y validación visual en iPhone. No requiere SQL, Edge Functions ni RESET.

# V95.2.9 — Identidad móvil en dos filas compactas

- Conserva sin cambios la composición aprobada de escritorio y tablet.
- Solo hasta 640 px: sitúa escudo y marca Madrid en una primera fila; centra debajo el nombre del club y la temporada.
- La cabecera aprovecha mejor el ancho, reduce el apilado visual y adelanta ligeramente el acceso y los patrocinadores, sin recortar campos ni zonas táctiles.
- Mantiene versión global y modo soporte. Estado: pendiente de despliegue y validación visual en iPhone. No requiere SQL, Edge Functions ni RESET.

# V95.2.8 — Jerarquía y altura de cabecera en móvil

- Conserva sin cambios la composición de escritorio validada en V95.2.6.
- Solo hasta 640 px: reduce la composición Madrid a un máximo de 180 px y mantiene el escudo a 52 px para equilibrar ambas identidades.
- Reduce el aire vertical de la cabecera y el espacio previo al formulario, adelantando visiblemente el bloque de patrocinadores sin reducir campos ni zonas táctiles.
- Mantiene versión global y modo soporte. Estado: pendiente de despliegue y validación visual en iPhone. No requiere SQL, Edge Functions ni RESET.

# V95.2.7 — Proporciones y espacio de cabecera en móvil

- Conserva íntegramente el diseño de escritorio de V95.2.6 aprobado por el usuario.
- Solo hasta 640 px: reduce Madrid a un máximo de 220 px y da algo más de presencia al escudo del login.
- Compacta los espacios de la cabecera y del acceso para adelantar el pie de patrocinadores, sin alterar sus logos ni su distribución.
- Mantiene separada la versión global y conserva el modo soporte.
- Estado: candidata local; despliegue y aceptación visual en iPhone pendientes. No requiere SQL, Edge Functions ni RESET.

# V95.2.6 — Cabecera responsive sin solapamientos

- Reserva una franja propia para la versión global y conserva el activador de soporte de cinco pulsaciones.
- Elimina los límites de altura que reducían la composición Madrid y mantiene su proporción original.
- Login: dos zonas equilibradas en escritorio y dos filas compactas en móvil; temporada en una sola línea cuando cabe.
- Corrige las columnas de la cabecera autenticada para escudo, nombre, marca Madrid y controles; en tablet y móvil distribuye la marca en una segunda fila.
- Conserva el PNG aprobado, el formulario y los patrocinadores. No requiere migraciones, Edge Functions ni RESET.
- Estado: preparada para revisión; validación visual del usuario y despliegue pendientes.
- Corrige los títulos históricos duplicados de V95.2.2/V95.2.4 sin eliminar su contenido.

# V94.1.3

- Optimiza el guardado de la configuración económica de un equipo.
- Una modificación de cuota ya no recarga todo el modelo remoto de Fichas ni reconstruye Estructura.
- Tras la RPC sólo se recarga `configuracion_economica_equipo`, se sincroniza la referencia económica en memoria y se repinta la tabla económica.
- Añade diagnóstico `[Yebenes][PERF] Economía equipo` con tiempos `rpc_ms`, `refresh_ms` y `total_ms`.
- No modifica la RPC `configurar_economia_equipo` ni reglas de negocio.
- TEST-M continúa como objetivo principal de V94 tras cerrar la estabilización de rendimiento.

# V94.1.2

- Evita repintados visuales innecesarios al recuperar foco en Estructura, Entrenadores y Usuarios.
- Mantiene la revalidación de sesión, permisos y contexto Supabase.
- Fichas, RRMM, Personas y áreas Familia/Jugador conservan los refrescos remotos necesarios.
- TEST-M continúa como siguiente objetivo principal de V94.

# V94.1.1 — Homogeneización UX de listados e interacción

- Parte de V94.0 validada en DEVELOP, donde BUG-TEST-01 deja de reproducirse al navegar, cambiar de pestaña/aplicación y recuperar el foco desde Personas.
- Aplica la norma UX común de listados: cuando un registro tiene ficha de detalle, toda la fila es accionable, muestra cursor de interacción, feedback al pasar el ratón y permite apertura por teclado con Enter/Espacio.
- Personas elimina el botón redundante «Abrir» y abre la ficha pulsando cualquier zona de la fila.
- Estructura > Equipos elimina también el botón redundante «Abrir/Editar» cuando la fila ya representa la misma acción.
- Fichas/Jugadores, RRMM, Entrenadores y Estructura mantienen/alinean el mismo patrón de filas interactivas.
- Refuerza globalmente el cursor de interacción para botones, enlaces, pestañas, controles seleccionables y elementos con rol de botón; los controles deshabilitados muestran cursor no permitido.
- No modifica reglas de negocio, esquema Supabase, Edge Functions ni TEST-BASE.
- TEST-M continúa siendo el siguiente bloque principal de V94 tras validar esta normalización UX en DEVELOP y promoverla a TEST.
- Política de entrega: frontend completo con README, versión visible y `version.json` sincronizados.

# V94.0 — Estabilización multi-entorno y visibilidad de entorno

- Parte exactamente de V93.8 y mantiene su comportamiento funcional, incorporando únicamente estabilización técnica previa a las pruebas de volumen de V94.
- Añade una etiqueta discreta y permanente de entorno junto a la versión, obtenida de la misma configuración que selecciona Supabase: `DEVELOP`, `TEST`, `DEMO` y preparada para `PROD`.
- Corrige BUG-TEST-01 observado en TEST: al perder y recuperar el foco desde la vista Personas podían multiplicarse las peticiones hasta provocar `net::ERR_INSUFFICIENT_RESOURCES` y terminar mostrando `TypeError: Failed to fetch`.
- Reduce reconstrucciones innecesarias ante eventos de `storage`, evita precargar Personas cuando esa vista no está activa, elimina cargas duplicadas en la revalidación y serializa renders remotos concurrentes de Personas.
- Mantiene la lógica robusta de restauración/revalidación de sesión de V93.8 y el flujo multi-entorno `develop -> DEVELOP`, `test -> TEST`, `main -> DEMO`.
- TEST-BASE fase 1 ya está validado en Supabase TEST con 5 roles, 1 temporada, 8 categorías, 23 equipos, 8 reglas categoría/temporada, 1 configuración visual y 0 personas antes del bootstrap.
- Se completó el bootstrap administrativo de TEST: Persona sintética vinculada a Supabase Auth con perfiles `administrador` y `club`; login, selector multirrol y panel administrativo validados.
- Cambio Supabase Data API del 30/10/2026: toda nueva tabla/reconstrucción deberá declarar y versionar explícitamente los GRANT necesarios según mínimo privilegio; la validación de esquema deberá auditar también grants. No se concederá `anon` mecánicamente.
- El objetivo principal de V94 sigue siendo TEST-M: disponer de un juego de datos sintéticos mucho mayor en los entornos de desarrollo/prueba para validar rendimiento, listados, relaciones, RRMM, disponibilidad, históricos, RLS y detectar patrones N+1. Los datos de volumen no se copiarán automáticamente a DEMO/PROD.
- Política de entrega: cada versión se distribuye como frontend completo; `version.json`, versión visible y `README.md` deben quedar sincronizados antes de considerar una versión lista para desplegar.

# V93.8 — Restauración de sesión y continuidad de navegación

- El arranque y la reanudación ya no muestran Login mientras Supabase está resolviendo una sesión existente: se usa un estado neutro «Recuperando sesión…».
- Se conserva un snapshot vivo de navegación al pasar a segundo plano y antes de revalidar; al reconstruir Safari se restaura la sección, perfil/pestaña y ficha de entrenador cuando siguen siendo válidos.
- `showApp()` puede preservar la vista activa y deja de forzar Fichas durante restauraciones/revalidaciones.
- Se instrumentan tiempos de `getSession`, identidad, estructura y restauración total para localizar cuellos de botella.
- Las tareas no críticas de mayoría de edad y notificaciones se difieren hasta después de mostrar la aplicación, reduciendo el tiempo de espera percibido.
- Mantiene la telemetría remota de V93.7.2. No requiere SQL adicional ni cambios de Edge Functions.

# V93.7.2 — Telemetría remota de persistencia de sesión

- Mantiene la lógica funcional de V93.7.1 y añade telemetría técnica mínima en Supabase para que el diagnóstico sobreviva aunque Safari reconstruya la página o desaparezca el localStorage de sesión.
- Registra únicamente eventos de ciclo de sesión (BOOT, SIGNED_IN, TOKEN_REFRESHED, SIGNOUT_REQUESTED/COMPLETED, SIGNED_OUT, PAGEHIDE y presencia/desaparición de la clave Auth), versión, visibilidad, conectividad y un identificador técnico aleatorio del navegador.
- Nunca envía access tokens, refresh tokens, contraseñas, correos ni contenido de localStorage.
- Requiere ejecutar una vez `044_v93_7_2_telemetria_sesion.sql` antes de probar el frontend.
- La tabla de telemetría no expone lectura/escritura directa a anon/authenticated; la escritura se realiza mediante una RPC SECURITY DEFINER con eventos permitidos y metadatos limitados.
- Retención diagnóstica: 14 días, con purga oportunista desde la propia RPC.
- Corrige la documentación omitida de V93.7.1: esa versión instrumentó todas las rutas de `signOut` con `SIGNOUT_REQUESTED` y detectó aparición/desaparición observable de la clave Auth.

# V93.7.1 — Trazabilidad de destrucción de sesión

- Instrumenta todas las rutas conocidas de `signOut` mediante `SIGNOUT_REQUESTED`, `SIGNOUT_COMPLETED` y `SIGNOUT_THROWN`, incluyendo el motivo técnico.
- Detecta la aparición o desaparición observable de la clave de autenticación de Supabase durante la vida de la página.
- Mantiene la lógica funcional de V93.7; es una versión diagnóstica.
- Alinea la versión temprana de `index.html` con la versión publicada.
- Frontend-only: sin SQL ni cambios funcionales de Edge Functions.

# V93.7 — Consolidación de sesiones y continuidad de navegación

- La actividad de sesión se basa en interacción real del usuario (puntero/táctil/teclado), con escritura limitada a localStorage; recuperar foco o revalidar no reinicia por sí solo las 12 h.
- La caducidad por 12 h de inactividad y el máximo de 7 días se hacen efectivas con un diálogo propio no cancelable: primero se invalida la sesión local y después se obliga a volver al login.
- La caducidad técnica del JWT de Supabase (3600 s) sigue siendo independiente y se renueva mediante refresh token.
- Antes de una actualización automática se guarda un snapshot mínimo de navegación (sección, perfil propio/pestaña y ficha de entrenador/pestaña). Tras cargar la nueva versión se restaura si sigue siendo válido y el usuario conserva el mismo rol.
- Se mantiene temporalmente el diagnóstico Auth de V93.6.x para validar sesiones en Safari/Chrome.
- Frontend-only: sin SQL ni cambios funcionales de Edge Functions.

# V93.6.2 — Diagnóstico de origen y almacenamiento completo

- Mantiene V93.6.1 sin modificar la lógica de autenticación ni la política de sesión.
- Registra los nombres de todas las claves de localStorage/sessionStorage, pero nunca sus valores; para claves Auth solo conserva además su longitud.
- Añade origin, URL sin query/hash, referrer, modo standalone/PWA y navigator.storage.persisted() cuando está disponible.
- Añade una fotografía DIAGNOSTIC_BOOT_STORAGE lo antes posible para comparar el almacenamiento disponible al arrancar antes de la restauración de sesión.
- Objetivo: distinguir pérdida selectiva de Auth, cambio de origen/contexto o limpieza más amplia de almacenamiento en Safari/iOS.
- Frontend-only. Sin SQL ni cambios de Edge Functions.

# V93.6.1 — Diagnóstico autenticado y almacenamiento separado

- Mantiene V93.6 sin cambiar la política de sesión ni aplicar todavía una corrección de autenticación.
- Añade «Diagnóstico de sesión» también en Perfil -> Seguridad mientras el usuario está autenticado.
- El diagnóstico captura una instantánea `getSession()` al abrirse.
- Distingue `localStorage` y `sessionStorage`, mostrando solo nombres de claves y longitudes, nunca el contenido de tokens ni contraseñas.
- Permite comparar el estado inmediatamente después del login, durante la suspensión de Safari y tras una eventual pérdida de sesión.
- Frontend-only. Sin SQL ni cambios de Edge Functions.

# V93.6 — Diagnóstico de persistencia de sesión móvil

- Instrumentación local y no sensible de Supabase Auth: INITIAL_SESSION, SIGNED_IN, TOKEN_REFRESHED, SIGNED_OUT y demás eventos emitidos por onAuthStateChange.
- Registra visibility/focus, pagehide/pageshow, conectividad y resultados de getSession/getUser durante restauración y revalidación.
- Nunca guarda contraseñas ni contenido de access/refresh tokens; solo presencia, expiración y metadatos técnicos mínimos.
- Botón «Diagnóstico de sesión» disponible incluso desde Login para copiar el registro después de reproducir el fallo.
- V93.6 es diagnóstica: no cambia la política acordada de 12 h de inactividad / 7 días máximos ni introduce una nueva hipótesis de corrección.
- Frontend-only. Sin SQL ni cambios de Edge Functions.

# V93.5 - Política de sesión y recuperación robusta en móvil

- Fija política funcional: 12 horas de inactividad y 7 días de duración máxima por sesión local.
- Mantiene `persistSession:true` y `autoRefreshToken:true`; al recuperar foco primero usa `getSession()` para recuperar/refrescar la sesión persistida antes de validar al usuario.
- Corrige el bug móvil reproducible de V93.4.1: un JWT técnico caducado tras quedar Safari en segundo plano ya no provoca `signOut()` inmediato.
- Un error temporal de red o de carga de contexto no equivale a logout: se conserva la sesión y se permite reintentar.
- Solo una ausencia real de sesión, un refresh token inválido/revocado, 12 h de inactividad, 7 días de vida máxima o pérdida real de permisos llevan a Login.
- El cierre de sesión manual pasa a ser local al dispositivo (`scope: local`) para no revocar inadvertidamente las sesiones del mismo usuario en otros dispositivos.
- Mantiene el control global de versión y la preservación de navegación de V93.4.1.
- Frontend-only: sin SQL ni cambios de Edge Functions.

# V93.4.1 - Hotfix de actualización obligatoria del frontend

- Corrige el diálogo de versión nueva de V93.4: ya no existe opción Cancelar.
- Una versión obsoleta queda bloqueada y, tras aceptar el aviso, se fuerza navegación con cache-busting.
- Antes de navegar se eliminan registros de Service Worker y Cache Storage disponibles para evitar reutilizar recursos antiguos.
- Mantiene sin cambios la revalidación en caliente y preservación de navegación de V93.4.
- Release frontend-only: sin SQL ni cambios de Edge Functions.

# V93.4 — revalidación en caliente sin perder navegación (18/10/2026)

- Separa explícitamente el arranque completo de la aplicación de la revalidación en caliente por `focus` / `visibilitychange`.
- La revalidación en caliente no llama a `showApp()`, no ejecuta `setView()` y no cierra modales si la sesión y los permisos siguen siendo válidos.
- Conserva la sección activa, la ficha/modal abierto y la subpestaña activa; refresca sus datos desde Supabase en el mismo contexto.
- Perfil propio: `Perfil -> Disponibilidad` permanece en Disponibilidad tras bloquear/desbloquear o recuperar foco.
- Ficha administrativa: `Entrenadores -> persona -> Disponibilidad` conserva entrenador y pestaña tras recuperar foco.
- Solo se reconstruye la navegación si cambian realmente los roles/permisos; solo se vuelve a Login si la sesión deja de ser válida.
- Mantiene el control global de versión publicada de V93.3 para todos los módulos y roles.
- Frontend-only: no requiere SQL ni cambios de Edge Functions.

# V93.3 — foco estable y control de versión publicada (17/10/2026)

- Corrige el fallo reproducible de V93.2 que devolvía a Fichas al recuperar el foco.
- La revalidación conserva la sección activa (Entrenadores, RRMM, Estructura, etc.) y no reinicia la navegación global.
- `focus` y `visibilitychange` comparten las operaciones en curso para evitar revalidaciones duplicadas.
- Al recuperar foco/visibilidad se consulta `version.json` sin caché. Si la versión publicada es distinta, se bloquea la continuidad y se solicita actualizar la aplicación antes de seguir operando.
- Se mantiene la recarga desde Supabase de las pestañas administrativas del entrenador introducida en V93.2.
- Frontend-only: no requiere SQL ni cambios de Edge Functions.

# V93.2 — refresco efectivo de sesiones y fichas abiertas (17/10/2026)

- Corrige la protección frente a datos obsoletos detectada con dos sesiones simultáneas.
- Al recuperar foco se revalida el contexto si hace al menos 60 s desde el último contraste con servidor.
- Las pestañas administrativas del entrenador recargan sus datos desde Supabase antes de mostrarse; Disponibilidad deja de reutilizar la instantánea con la que se abrió el modal.
- Se mantiene el cierre de modales tras inactividad prolongada y la autoridad final de RLS/RPC.
- Frontend-only: no requiere SQL ni cambios de Edge Functions.

# V93.1 — corrección del histórico RRMM (17/10/2026)

- Corrige el RPC `obtener_historico_entrenador`: el CTE unificado declara explícitamente la columna `metadata`, evitando `column e.metadata does not exist`.
- Mantiene íntegra la protección de sesión/estado obsoleto introducida en V93.
- El SQL 043 ejecuta realmente el RPC de Andrés durante la verificación; ya no basta con comprobar que la función existe.
- Conserva la incorporación al histórico de cita RRMM programada y `No asistió`.
- Migración asociada: `043_v93_1_fix_historico_rrmm.sql`.

# V93 — sesiones frescas e histórico RRMM completo (17/10/2026)

- Revalida la sesión y los roles contra Supabase al recuperar la aplicación tras inactividad.
- Tras 15 minutos sin interacción, la primera acción se bloquea, se refresca el contexto y se exige repetirla sobre datos actuales.
- Tras permanecer oculta 5 minutos, la aplicación refresca sesión, Persona, roles, temporada y datos operativos al volver.
- Si la sesión o los roles dejan de ser válidos, no se permite continuar con el estado antiguo.
- Los modales abiertos se cierran al refrescar un contexto antiguo para evitar guardar formularios cargados con datos obsoletos.
- Histórico de entrenador incorpora citas RRMM y sus transiciones (programada, modificada, cancelada, no asistió).
- Las citas pasadas muestran el encabezado “Cita RRMM · pendiente de resultado”, no “Próxima cita RRMM”.
- Paquete de frontend verificado: exactamente 7 archivos publicables, sin .bak ni temporales.
- README corregido: V92.1 y V92.2 aparecen una sola vez cada una.
- Migración asociada: 042_v93_historico_rrmm_sesiones.sql.

## V92.2 — ciclo de vida RRMM y citas pasadas

- Las citas programadas no desaparecen al pasar su fecha: se muestran como pendientes de resultado.
- En Reconocimiento médico, una cita pasada sin resultado muestra “Pendiente de resultado”.
- La cita pasada permite Registrar reconocimiento, Reprogramar cita o marcar No asistió.
- Registrar un RRMM conserva el cierre automático de la cita como realizada.
- Reprogramar crea una nueva cita y conserva la anterior en histórico.
- El comportamiento aplica por Persona tanto a jugadores como a entrenadores sin ficha de jugador.

## V92.1 — RRMM y citas transversales por Persona (09/10/2026)

- Entrenadores > RRMM incorpora **Gestionar RRMM / cita**.
- El mismo gestor Reconocimiento médico / Cita RRMM se reutiliza desde Fichas y Entrenadores.
- Una Persona que solo sea entrenador puede registrar reconocimiento y programar/modificar/cancelar cita sin necesitar ficha de jugador.
- Si una Persona es jugador + entrenador, ambas rutas comparten el mismo RRMM y la misma cita; no se duplican datos.
- El frontend usa la Persona como identidad del gestor y conserva jugador_id cuando existe por compatibilidad.
- Requiere migración SQL 040 antes de publicar el frontend.

## V92 — Histórico y trazabilidad del entrenador (08/10/2026)

- La pestaña Histórico pasa de mostrar solo asignaciones a una línea temporal unificada.
- Integra equipos/funciones, auditoría, formación, licencias RFFM, RRMM y disponibilidad confirmada.
- Los cambios de función muestran antes → después y actor cuando existe auditoría.
- No inventa hechos pasados ni actores que la base no pueda acreditar.
- La carga se realiza mediante `obtener_historico_entrenador`.
- V92 añade trazabilidad futura de cambios relevantes sobre formación, licencias, RRMM y disponibilidad.

## V91.2 — Pulido UX de V91.1 (07/10/2026)

- Formación y licencias: RRMM deja de duplicarse en Conclusión automática; Banquillo explicita “Pendiente de acreditar licencia RFFM” y muestra el motivo derivado.
- Listado de Entrenadores: indicadores etiquetados explícitamente como RRMM / Banquillo para evitar ambigüedad.
- Fichas/Jugadores: tabla compactada en escritorio para mantener visible RRMM sin provocar scroll horizontal.
- Perfil propio: se elimina el bloque vacío Datos de contacto; Mi perfil queda centrado en perfiles activos y remite Seguridad para credenciales.
- RRMM: Reconocimiento médico abre siempre como primera pestaña y muestra un diagnóstico visible (En vigor / vence ≤90 / vence ≤30 / vencido / sin fecha), con acceso directo a Programar cita RRMM cuando requiere actuación.
- Se mantiene un único cálculo de vigencia RRMM para toda la aplicación.
- Disponibilidad: se elimina texto redundante en la vista administrativa; permisos y reglas de V90.1 permanecen intactos.
- Sin cambios de modelo, SQL, Edge Functions, cron, Vault ni secrets.

## V91.1 — Paquete UX agrupado (07/10/2026)

- Perfil propio reorganizado en pestañas: Mi perfil / Disponibilidad / Seguridad.
- Listado de Entrenadores compactado: fila completa clicable, sin botón Abrir, equipos e indicadores resumidos.
- Disponibilidad responsive: sin scroll horizontal forzado y separación visual Día · horario.
- Mensaje de compatibilidad distingue entre “sin incompatibilidades” y “sin horarios de equipo cargados”.
- Gestión RRMM separada en pestañas Reconocimiento médico / Cita RRMM.
- Listado Fichas/Jugadores incorpora columna RRMM con estado y fecha de validez.
- Sin cambios de modelo, SQL, Edge Functions, cron, Vault ni secrets.

## V91.1 — Disponibilidad solo editable por el propio entrenador (07/10/2026)

- Hotfix de seguridad y UX sobre V90.
- Club y Administrador ven la disponibilidad exclusivamente en modo consulta; desaparecen selectores y acciones de guardado/confirmación en la ficha administrativa.
- La vista administrativa identifica explícitamente que la información ha sido declarada por el entrenador.
- El propio entrenador mantiene el editor completo desde su Perfil.
- Backend V91.1 bloquea escrituras directas de disponibilidad por roles administrativos y el RPC solo admite al `auth_user_id` de la Persona asociada al entrenador.
- No cambia el modelo de datos ni las reglas horarias de V90.
- Migración asociada: `038_v90_1_disponibilidad_solo_entrenador.sql`.
- Edge Functions, cron, Vault y secrets: sin cambios.

## V90 — Disponibilidad semanal de entrenadores (07/10/2026)

- Implementa la gestión de disponibilidad semanal por entrenador y temporada sobre el modelo creado en V84.
- Una sola franja por día.
- Lunes a viernes: horario operativo 16:00–00:00.
- Sábado y domingo: horario operativo 08:00–00:00.
- Estados por día: Sin indicar (solo borrador), No disponible, Todo el horario del club, Disponible desde, Franja horaria.
- `00:00` se admite como cierre al final de la jornada.
- Guardar borrador deja la disponibilidad pendiente de confirmar; Confirmar disponibilidad exige los siete días y actualiza `disponibilidad_confirmada_at`.
- Club/Admin pueden gestionar cualquier entrenador. El propio entrenador puede gestionar su disponibilidad desde Perfil.
- La ficha de Entrenador muestra la semana completa y avisos no bloqueantes de incompatibilidad con `horarios_equipo` de sus equipos activos.
- El listado distingue entrenadores activos pendientes/confirmados y evita marcar como pendiente a quien no tiene asignación actual.
- Migración asociada: `037_v90_disponibilidad_entrenadores.sql`.
- Edge Functions, cron, Vault y secrets: sin cambios.

## V89 — Cambio de función en el mismo día sin duplicar asignación activa (06/10/2026)

- Corrige el error de V88 `duplicate key value violates unique constraint "asignacion_entrenador_activa_uq"` al guardar un cambio de Segundo entrenador a Entrenador principal con la misma fecha de inicio.
- La causa era de persistencia: V88 cancelaba la fila anterior e intentaba insertar otra fila activa para el mismo entrenador/equipo; la regla única legacy de asignación activa seguía bloqueando esa inserción.
- V89 mantiene esa regla de integridad y cambia el algoritmo: si equipo + `fecha_desde` son los mismos y cambia únicamente la función, se actualiza la fila existente **in-place** en vez de insertar otra.
- Si el cambio del mismo día es a Entrenador principal, primero se finaliza/cancela de forma controlada al principal anterior y después se transforma la asignación del nuevo principal, evitando que actúe el trigger de principal único contra un conflicto todavía abierto.
- Se registra auditoría del cambio de función y se conserva la auditoría de sustitución de principal.
- Los cambios de función con fecha posterior mantienen la lógica V88: etapa anterior hasta el día previo y nueva etapa desde la fecha indicada.
- Migración asociada: `036_v89_cambio_funcion_mismo_dia.sql`.
- Frontend funcional: sin cambios respecto a V88; solo marcador/caché actualizado a V89.
- Edge Functions, cron, Vault y secrets: sin cambios.

## V88 — Cambio de función y sustitución coordinada de entrenador (06/10/2026)

- Corrige el caso detectado en V87 al convertir en **Entrenador principal** a una Persona que ya tiene otra función activa en el mismo equipo.
- El frontend deja de tratarlo como un solapamiento inválido y propone explícitamente un **cambio de función**.
- Si la nueva función empieza el mismo día que la etapa existente, sustituye la función pendiente sin crear una etapa de duración cero.
- Si empieza más tarde, conserva la función anterior hasta el día previo y abre la nueva etapa desde la fecha indicada.
- Si la nueva función es Principal y existe otro Principal, coordina ambos cambios: finaliza al Principal anterior y cambia la función del nuevo Principal en una única operación de guardado.
- El RPC conserva la reconciliación segura introducida en V87 y admite el ajuste explícito de `fecha_hasta` de la etapa anterior para preservar correctamente el histórico.
- Migración asociada: `035_v88_cambio_funcion_entrenador.sql`.
- Edge Functions, cron, Vault y secrets: sin cambios.

## V87 — Reconciliación segura de asignaciones de entrenador (06/10/2026)

- Corrige el fallo de V85/V86 por el que añadir a Andrés como **Segundo entrenador** de Prebenjamín A terminaba con `El equipo ya tiene un entrenador principal en ese periodo`.
- Causa localizada: el RPC cerraba todas las asignaciones vigentes del entrenador y las recreaba; al recrear una asignación principal sin cambios, el trigger la enfrentaba con su propia fila histórica recién cerrada.
- `guardar_asignaciones_entrenador` pasa a reconciliar el estado final: conserva asignaciones idénticas, cierra/cancela solo las retiradas o modificadas e inserta solo las nuevas.
- Reglas protegidas en backend:
  - una Persona no puede tener dos asignaciones solapadas en el mismo equipo;
  - pueden coexistir Principal + Segundo si son Personas distintas;
  - pueden existir varios Segundos entrenadores;
  - sigue prohibido tener dos Principales solapados en el mismo equipo;
  - la sustitución expresa de Principal sigue cerrando la etapa anterior y conservando auditoría.
- Migración asociada: `034_v87_reconciliacion_asignaciones_entrenador.sql`.
- Frontend: solo cambio de marcador/caché a V87; se mantiene el hotfix V86 de `auth_user_id`.

## V86 — Hotfix guardado de entrenador existente (06/10/2026)

- Corrige `Cannot read properties of undefined (reading 'auth_user_id')` al guardar un entrenador existente desde perfil Club.
- `saveRemoteCoach()` ya no presupone que `dbPersons` esté cargado: reutiliza `person?.auth_user_id` o, como respaldo, `old?.userId`.
- No cambia SQL, Edge Functions ni modelo de datos.

## V85 — Principal único y correcciones de Entrenadores/RRMM (06/10/2026)

- Corrige el cálculo RRMM de +18 meses para que no reste un día por conversión UTC.
- Limpia de la interfaz los campos legacy de formación/licencia y Observaciones.
- Corrige la validación de correo del entrenador para usar el correo maestro de Persona.
- Mejora el filtro de jugador/entrenador (`Perfil jugador`, `También es jugador`, `No es jugador`).
- Añade control de un único Entrenador principal por equipo/periodo, con validación frontend y trigger backend.
- Añade sustitución controlada del principal, con cierre de etapa anterior y auditoría.
- Migración asociada: `033_v85_principal_unico_y_correcciones.sql`.

## V84 — Base normalizada de Entrenadores y RRMM transversal (06/10/2026)

- Introduce la primera base del nuevo modelo de Entrenadores: temporadas, formaciones/titulaciones, licencias RFFM, disponibilidad y conclusiones derivadas.
- RRMM se prepara como dato transversal de Persona; la propuesta automática pasa a 18 meses y la fecha oficial informada sigue siendo la que gobierna avisos y vigencia.
- Corrige el `CHECK` de `historico_citas_rrmm` que impedía registrar reconocimientos.
- Añade primera vista operativa de Entrenadores con indicadores, búsqueda y filtros.
- `gestionar-acceso` V5 incorpora el flujo de invitación para entrenador activo cuando la Persona necesita acceso.
- Migración asociada: `032_v84_entrenadores_rrmm_base.sql`.

## V83 — Estado automático, RRMM y avisos operativos RFFM (04/10/2026)

- La tramitación avanza automáticamente: 4/4 documentos validados => documentación validada; si además hay equipo, RRMM vigente y economía habilitada => Listo para federar.
- Se eliminan las confirmaciones manuales redundantes de documentación/listo para federar del flujo ordinario.
- El fraccionamiento Cluber validado se representa como requisito económico cumplido (verde), aunque exista saldo pendiente.
- Cuando tutor/jugador comunica autorización o firma RFFM, Club y Administrador reciben una notificación operativa.
- El contador/filtro Por revisar incluye requisitos RFFM aportados o comunicados pendientes de comprobación.
- Acciones RFFM con tamaño equivalente y texto más claro: “No se ha podido verificar”.
- RRMM propone automáticamente +2 años al cambiar la fecha del reconocimiento y bloquea fechas de validez incoherentes.
- Registrar un reconocimiento cierra como realizada la cita programada anterior correspondiente y deja de mostrarla como próxima.
- Migración asociada: `031_v83_estado_automatico_rrmm_y_avisos.sql`.

# C.D. Los Yébenes San Bruno — Frontend

## V82 — Consolidación documental y robustez UX (04/10/2026)

- Corrige la excepción `formatDate is not defined` al abrir desde Club una ficha con requisitos RFFM declarados como realizados.
- Mantiene accesible `Gestionar documentación` aunque un requisito esté pendiente de verificación: el bloqueo es por requisito, no por toda la documentación.
- `Confirmar documentación` queda deshabilitado mientras falten requisitos obligatorios por validar, manteniendo además la validación de backend.
- Añade protección de doble clic al solicitar correcciones.
- Amplía el indicador visual de Documentos para incluir requisitos aportados o pendientes de verificación.
- Mantiene el circuito V81 de correcciones, cola operativa y emails HTML corporativos.
- Migración asociada: `030_v82_robustez_documental_e_idempotencia.sql`.

## V81 — Respuesta a correcciones, cola operativa y correos con identidad visual (03/10/2026)

- Las solicitudes de correcciones se responden desde un modo contextual tanto para Jugador adulto como para Tutor/Familia.
- Se muestra el motivo enviado por el Club dentro del formulario de revisión.
- La acción pasa a ser `Guardar y enviar al club para revisión` y funciona aunque no se modifique ningún campo.
- Al responder, la ficha abandona `Correcciones solicitadas/Devuelto a familia` y vuelve a `Pendiente de revisión`.
- Se registra el evento de respuesta en histórico y auditoría y se genera aviso al Club.
- Un guardado ordinario sin ningún cambio ya no muestra falsamente `Datos de contacto actualizados`.
- Los correos operativos tienen un procesador cada minuto, mientras el mantenimiento diario se conserva para procesos de fecha y como respaldo.
- La identidad visual se centraliza en `configuracion_visual_club`: web y correos consumen el mismo logo y paleta.
- `procesar-notificaciones` envía ahora HTML con cabecera del club, escudo y estética coherente con la web, manteniendo también versión de texto plano.
- Migración asociada: `029_v81_respuesta_correcciones_tema_y_cola.sql`.

## V80 - 03/10/2026
- Tramitacion del Club simplificada: la accion principal explica que debe hacerse en cada estado; el cambio manual de estado queda bajo **Acciones avanzadas**.
- La devolucion de una ficha se adapta al destinatario: **Solicitar correcciones al jugador** para adultos autorrepresentados y **Solicitar correcciones a la familia** cuando existe tutor activo.
- Nueva RPC `solicitar_correcciones_inscripcion`: registra historico y auditoria y genera una notificacion al destinatario correcto.
- Cambiar solo el telefono de un jugador adulto ya no devuelve la inscripcion a revision. Nombre, apellidos, nacimiento y DNI/NIE siguen considerandose cambios sensibles.
- El historico del Club incorpora los eventos de representacion, incluido el fin por mayoria de edad y el paso a autorrepresentacion.
- Se elimina la etiqueta residual `MIS JUGADORES` del perfil Jugador; se muestra `MI FICHA`.
- Mantiene todas las mejoras V79: autorrepresentacion, 3 requisitos RFFM para adultos, responsive iOS y mantenimiento automatico.
- Migracion asociada: `028_v80_tramitacion_adulto_e_historico.sql`.

## Historico


## V79 - 02/10/2026
- Autorrepresentacion visible para jugadores adultos en Familia y Club.
- Los adultos dejan de computar la autorizacion paterna RFFM: pasa de 4 a 3 requisitos aplicables.
- El jugador adulto puede modificar sus propios datos; el correo se mantiene en Perfil.
- DNI/NIE, telefono y correo visibles en Datos del jugador.
- Campos de tutor de solo lectura con estilo gris coherente.
- Correccion del zoom automatico de Safari/iPhone en inputs (16 px + viewport-fit).
- Textos del perfil Jugador adaptados: Mi ficha / Estado de mi ficha.
- Backend preparado para mantenimiento programado y procesamiento automatico de notificaciones.
- Cadencia Mailtrap aumentada para reducir errores 429.

## V78 — Validaciones de menores y correo verificado (30/09/2026)

- Corrige el alta de menores en Supabase eliminando la ambigüedad `persona_id` de `registrar_menor`.
- Desde los 14 años se exige DNI/NIE propio del jugador, tanto en frontend como en backend.
- Todos los DNI/NIE que se introduzcan o modifiquen se validan por formato y letra de control: DNI (8 cifras + letra) y NIE (X/Y/Z + 7 cifras + letra). La validación existe en frontend y también en base de datos mediante trigger, por lo que no puede omitirse llamando directamente al backend.
- Se mantiene correo propio obligatorio desde los 16 años y para cualquier entrenador menor.
- Los formularios de alta/cambio de correo relevantes piden escribir el correo dos veces; el segundo campo bloquea pegar y arrastrar texto.
- En alta/edición de menores, correo y teléfono del tutor se muestran en solo lectura y proceden de la Persona autenticada.
- Familia muestra acciones pendientes si un entrenador menor autorizado carece de correo y si un jugador de 14+ carece de DNI/NIE.
- Las fichas de Familia cargan el documento principal del jugador para su revisión.
- README ordenado de más reciente a más antiguo.
- Migración asociada: `026_v78_validaciones_menor_y_correccion_registrar.sql`.
- Edge Function: sin cambios respecto a V76/V77 (`gestionar-acceso` V4).

## V77 - Ciclo de email y mayoría de edad
- Avisos visibles de acciones pendientes en Familia.
- Correo propio obligatorio desde 16 años y para entrenador menor.
- Preparación a 90/30 días antes de los 18.
- Mayoría de edad no cierra representación si falta correo.
- Cambio de correo sin perder identidad ni historial; sincroniza login cuando existe Auth.
- Club puede editar datos deportivos de equipos.

## V74

- Corrige el error `Invalid time value` al mostrar autorizaciones revocadas o históricas: el formateador de fechas admite tanto fechas SQL (`YYYY-MM-DD`) como timestamps de Supabase.
- Las asignaciones de entrenador canceladas por revocación del tutor dejan de eliminarse físicamente: se conservan en `asignaciones_entrenador_equipo` con marca de cancelación y motivo.
- Las vistas operativas excluyen las asignaciones canceladas, manteniéndolas disponibles para histórico y auditoría.
- La revocación continúa bloqueando nuevas asignaciones mientras el entrenador siga siendo menor y no exista una nueva autorización vigente.

## V74
- El perfil Club puede solicitar o relanzar la autorización del tutor para un entrenador menor desde la propia ficha del entrenador.
- Si la autorización está pendiente se informa del estado y se mantiene bloqueada la creación de asignaciones.
- Si está revocada, rechazada o no existe, Club/Admin pueden solicitar una nueva autorización sin modificar el perfil Entrenador.

## V72

- Las autorizaciones de entrenador menor dejan de ocupar un bloque general en la portada de Familia.
- Autorizar, rechazar y revocar se gestionan dentro de la ficha del menor afectado, en la pestaña **Datos**.
- Una autorización vigente muestra su fecha y el botón **Revocar autorización** dentro de la ficha del niño.
- Las solicitudes pendientes aparecen también dentro de la ficha correspondiente con **Autorizar / Rechazar**.
- El histórico del consentimiento queda asociado visualmente al menor, evitando ocupar espacio en familias con varios jugadores.
- Sin cambios de backend respecto a V71; la migración 023 sigue siendo la vigente.

## V71

- Tutor/Familia puede consultar autorizaciones vigentes e histórico de entrenador menor.
- Se añade revocación expresa por el mismo tutor que concedió la autorización.
- Revocar finaliza inmediatamente las asignaciones activas del entrenador menor y cancela las futuras, conservando trazabilidad en auditoría.
- El perfil Entrenador no se elimina al revocar: simplemente vuelve a quedar bloqueado para asignaciones mientras sea menor.
- Se mantiene la validación backend de autorización antes de guardar asignaciones.

## V70
- Mejora el circuito de entrenadores menores: la autorización del tutor se comprueba ya al pulsar **Añadir asignación**, manteniendo además el bloqueo de backend al guardar.
- Tras un rechazo de backend se restaura la lista persistida y no queda una asignación ficticia marcada como activa.
- La autorización del tutor usa un diálogo integrado con texto explícito e independiente de la representación como jugador.
- El listado de entrenadores muestra el estado de autorización del tutor para técnicos menores.
- La ficha de perfiles del Administrador muestra feedback claro cuando un entrenador menor queda pendiente de autorización.
- Los datos maestros de Persona en la ficha de Entrenador permanecen en solo lectura; el estado mostrado se etiqueta expresamente como estado del entrenador.
- Se mantiene la separación entre Jugador deportivo (`jugadores.activo`) y perfil de acceso Jugador: los menores son representados por su tutor y no necesitan perfil de acceso Jugador activo hasta la mayoría de edad.

## V69 - estado y reenvío de activación de cuentas internas

- La ficha de Persona distingue entre cuenta vinculada pendiente de activación y cuenta ya activada.
- El Administrador puede reenviar un enlace de activación a cuentas internas pendientes.
- Para cuentas ya creadas en Supabase Auth se utiliza un enlace de recuperación/establecimiento de contraseña, evitando duplicar usuarios y el problema de re-invitar un correo ya registrado.
- No modifica la migración 021 ni el modelo de datos.

## V69
- Recuperación de contraseña desde la pantalla de acceso.
- Flujo específico para enlaces de recuperación con establecimiento de nueva contraseña.
- Diferenciación entre confirmación de autoregistro y recuperación de contraseña.
- Mensajes de autenticación revisados.

## V67 - corrección del flujo de invitación

- Evita forzar `refreshSession()` después de cambiar la contraseña desde una invitación, corrigiendo `Invalid Refresh Token: Refresh Token Not Found`.
- Actualiza el texto del primer acceso para indicar que el usuario está creando su contraseña tras aceptar la invitación, no sustituyendo una contraseña temporal.
- El alta administrativa espera a que el listado remoto de Personas se refresque antes de mostrar la confirmación.
- Sin cambios en migraciones SQL ni Edge Functions respecto a V65/V66.

## V66 — Corrección visual del perfil Tutor/Familia (29/09/2026)

- Corrige el directorio de Personas para mostrar el perfil `tutor` dentro de **Perfiles de acceso**.
- La etiqueta visible se presenta como **Tutor/Familia**.
- No modifica Supabase, la migración 021 ni las Edge Functions de V65.

## V65 — Identidad multirrol, invitaciones, mayoría de edad y entrenador menor (29/09/2026)

- El Administrador crea únicamente perfiles internos: Administrador, Club y Entrenador.
- Las cuentas internas se crean/vinculan mediante invitación por correo; el usuario establece su propia contraseña.
- Tutor/Familia y Jugador se adquieren por autoregistro y reutilizan la Persona existente cuando coincide el correo.
- La mayoría de edad finaliza la representación ordinaria, activa el perfil Jugador y genera avisos al jugador y al tutor.
- El alta/edición del menor permite guardar un correo propio para preparar esa transición.
- Un Entrenador menor necesita representación activa como jugador y una autorización específica de su tutor antes de recibir asignaciones de equipo.
- Se añade la gestión de esa autorización desde el área Tutor/Familia.
- Migración asociada: `021_v65_identidad_mayoria_y_entrenadores_menores.sql`.
- Edge Function asociada: `gestionar-acceso` V2 (`gestionar-acceso-v2-index.ts`).

## V64 — Corrección de versionado visible (29/09/2026)

- Corrige la etiqueta de la pantalla de inicio, que seguía mostrando V62.
- Alinea `index.html`, `app.js` y `version.json` en V64.

## V63 — Alta de cuentas internas desde Administrador (29/09/2026)

### Objetivo
La aplicación ya puede crear cuentas de Supabase Auth para Personas internas sin entrar manualmente en el Dashboard de Supabase. El flujo queda centrado en **Persona → perfiles → cuenta de acceso**.

### Flujo de alta
1. Administrador crea o abre una Persona.
2. Asigna al menos un perfil de acceso (por ejemplo, **Club**).
3. En **Acceso y roles → Cuenta de acceso** pulsa **Crear cuenta con contraseña temporal**.
4. La Edge Function `gestionar-acceso` crea el usuario Auth, confirma el correo internamente, vincula `personas.auth_user_id` y devuelve una contraseña aleatoria de 14 caracteres que solo se muestra una vez al administrador.
5. En el primer login, `app_metadata.must_change_password=true` obliga a cambiar la contraseña antes de cargar cualquier perfil de la aplicación.
6. Después, cualquier usuario puede volver a cambiar su contraseña desde **Perfil**.

### Seguridad
- La creación de usuarios se ejecuta exclusivamente en una **Supabase Edge Function**; la clave secreta/service-role nunca se expone en el navegador.
- La función valida que quien solicita el alta tenga un rol `administrador` activo.
- La obligación de cambio se guarda en `app_metadata`, que no puede modificar directamente el usuario desde el cliente.
- La función también gestiona el cambio de contraseña propio y elimina `must_change_password` una vez realizado.
- No se almacena la contraseña temporal en tablas ni en localStorage.

### Edge Function nueva
Desplegar `supabase/functions/gestionar-acceso/index.ts` con nombre **gestionar-acceso**. No necesita secretos personalizados: utiliza las variables de Supabase disponibles en Edge Functions (`SUPABASE_URL`, `SUPABASE_SECRET_KEYS`/`SUPABASE_SERVICE_ROLE_KEY` y `SUPABASE_PUBLISHABLE_KEYS`/`SUPABASE_ANON_KEY`).

### Base de datos
- No requiere migración SQL nueva.
- Se apoya en el modelo de Personas y roles de la migración 021.

## V62 — Corrección de carga de perfil tras consolidar Usuarios en Personas

- Corrige una regresión de V61 que impedía iniciar sesión con `Cannot read properties of null (reading 'style')`.
- La causa era una referencia JavaScript residual a `usersNavButton`, eliminado del HTML al consolidar la gestión de Usuarios dentro de Personas.
- La inicialización de navegación y perfil ahora trata los controles opcionales de forma defensiva para que la ausencia de una vista no bloquee el login.
- Ajusta la rejilla de navegación de Administrador a las 6 opciones realmente visibles: Fichas, RRMM, Entrenadores, Estructura, Personas y Perfil.
- No requiere cambios de base de datos; mantiene íntegramente el modelo de Personas/roles introducido en V61 y la migración 021.


### Correcciones funcionales
- El perfil **Entrenador** carga únicamente jugadores con una asignación deportiva activa a alguno de sus equipos activos. Una asignación a Chupetines ya no arrastra jugadores de otras categorías/equipos.
- La vista Entrenador oculta por completo información económica: KPI de pago pendiente, columna Pago, pestaña Economía y requisito económico del progreso de ficha.
- Para Entrenador, el progreso operativo se calcula con 4 requisitos visibles: datos, equipo, documentación RFFM y RRMM. El pago continúa existiendo y bloqueando la tramitación para Club/Administrador, pero no se expone al técnico.
- Documentación y RRMM quedan en modo de **consulta operativa** para Entrenador. Se oculta la entrada de gestión RRMM desde la ficha y las acciones de validación documental siguen reservadas a Club/Administrador.
- Se ocultan al Entrenador los bloques de tramitación/devolución a familia y las acciones de activación/inactivación de jugador.
- La columna **Datos** del listado usa ahora el mismo criterio que la ficha del jugador (`remoteDataValidated`), eliminando discrepancias como “Pendiente” en tabla y “Completo” en detalle.
- Al entrar en la vista **Entrenadores** como Administrador/Club se recarga el listado directamente desde Supabase antes de renderizar, evitando información obsoleta tras cambios de roles/asignaciones.

### Modelo y base de datos
- No requiere migración SQL nueva.
- Se apoya en el saneamiento Persona/Entrenador de las migraciones 018–020.
- La asignación real del entrenador se toma exclusivamente de `asignaciones_entrenador_equipo`; no se infieren equipos por categoría ni por datos de la interfaz.

## V61 — Administración integral de Personas (29/09/2026)

## V61 - Administración integral de Personas (2026-09-29)

V61 consolida **Persona** como identidad maestra y mueve la administración de usuarios y perfiles a la vista Personas.

### Cambios funcionales
- La tabla Personas muestra identidad, correo, perfiles de acceso, relaciones, cuenta Auth y estado.
- Cada Persona se abre en una ficha con pestañas **Identidad / Acceso y roles / Relaciones**.
- El administrador puede modificar los datos de identidad y realizar una baja lógica (Activo/Inactivo) conservando el histórico.
- Los perfiles **Administrador, Club y Entrenador** se administran con checks.
- **Jugador · acceso propio** solo puede concederse a una Persona adulta. Al activarlo se reutiliza/crea su extensión `jugadores`; no necesita representación ordinaria para gestionarse a sí misma.
- **Tutor/Familia** no se concede manualmente: se muestra como perfil derivado de una representación activa.
- La condición de **Jugador federado** se muestra como relación derivada de la extensión `jugadores`, diferenciándola del perfil de acceso propio.
- Si existe una cuenta de Supabase Auth con el mismo correo, el administrador puede vincularla a la Persona desde la ficha.
- Se elimina del menú la vista separada **Usuarios**, al quedar su función consolidada en Personas.
- Entrenador sigue siendo una extensión de Persona; si se retira el perfil Entrenador con asignaciones activas, la operación se bloquea hasta finalizar dichas asignaciones.

### Migración 021
`021_administracion_personas_roles.sql` añade RPC seguras para:
- `guardar_persona_admin(...)`
- `actualizar_perfiles_persona_admin(...)`
- `vincular_auth_persona_por_email_admin(...)`

La baja es lógica. No se eliminan identidades con histórico operativo.

## V59 - 2026-09-28

### Entrenadores reales en Supabase
- La pantalla **Entrenadores** deja de depender del inventario local/demo cuando la sesión procede de Supabase.
- Alta y edición de entrenador vinculada a una `Persona` real: nombre, apellidos, email y teléfono.
- Datos federativos/operativos: tipo y número de licencia, curso de delegado, observaciones y activo/inactivo.
- Un entrenador puede tener una o varias asignaciones a equipos con **Primer entrenador / Segundo entrenador / Delegado**, fecha de inicio y fecha fin.
- Las reasignaciones conservan histórico en `asignaciones_entrenador_equipo`; las ediciones del mismo día no generan duplicados innecesarios.
- Si la Persona ya dispone de cuenta Supabase Auth, la migración garantiza el rol `entrenador`, permitiendo que el control de acceso existente limite su vista a jugadores de sus equipos.
- Los contadores de entrenadores de **Estructura** pasan a calcularse con las asignaciones reales cargadas de PostgreSQL.
- La cola de citas RRMM ya existente utiliza estas asignaciones reales, por lo que los técnicos con email reciben las notificaciones de jugadores de sus equipos.
- Modal de entrenador revisado para móvil: campos y asignaciones se apilan y los botones mantienen tamaño táctil.

### Base de datos
- Requiere **migración 017 — Entrenadores reales**.
- Añade metadatos federativos a `entrenadores`, función a `asignaciones_entrenador_equipo` y RPC seguras `guardar_entrenador` / `guardar_asignaciones_entrenador`.

## V59 — Persona como origen de Entrenadores

- El alta de entrenadores deja de crear identidades independientes: **Persona → rol Entrenador → datos técnicos → asignaciones**.
- `Entrenadores` queda como vista exclusivamente operativa de técnicos; se elimina el listado duplicado de equipos.
- El número de entrenadores por equipo se consulta en `Estructura`, dentro del listado único de equipos.
- `Personas` usa datos reales de Supabase para Administrador, permite crear una identidad base y asignar/revisar el rol Entrenador.
- Si una Persona ya tiene otros roles o usuario Auth, se reutilizan sin crear duplicados.
- El formulario de Entrenador selecciona una Persona existente y usa la RPC `asignar_rol_entrenador`; los datos de identidad quedan de solo lectura en esta vista.
- Se conservan función por equipo, vigencia, licencia, curso de delegado, estado e histórico de asignaciones.
- No requiere nueva migración: depende de las migraciones 018–020 ya aplicadas.

## V57 - 2026-09-28

### Corrección crítica de sustitución documental
- Corrige el error `subtipo is not defined` al sustituir una fotografía o documento desde la vista Familia.
- La causa era una referencia incorrecta en la actualización optimista del documento activo: se usaba `subtipo` en lugar de la variable real `subtype`.
- Tras una sustitución correcta, la nueva versión se muestra inmediatamente, se cierra el modo de sustitución y **Ver documento** apunta al archivo activo más reciente.
- La versión anterior se conserva como sustituida/histórica.
- Sin cambios de base de datos ni migraciones.

## V56 - 2026-09-28

### Sincronización tras sustituir documentación
- Tras subir una nueva versión, la ficha documental se refresca con el documento activo más reciente.
- Se limpia el selector de archivo y se cierra automáticamente el modo **Sustituir documento**.
- **Ver documento** queda asociado a la versión activa, manteniendo las anteriores en histórico.
- Se evita reabrir con `showModal()` un diálogo documental ya abierto durante el refresco.
- Sin cambios de base de datos ni migraciones.

## V56 — Sustitución documental sincronizada (28/09/2026)

### Correcciones funcionales
- Tras sustituir un documento desde Familia, la tarjeta se actualiza inmediatamente con la **nueva versión activa**.
- El modo **Sustituir documento** se cierra automáticamente después de una subida correcta; desaparecen el selector y el botón `Subir`.
- El nombre, tipo y enlace de **Ver documento** pasan a apuntar a la última versión aportada.
- La versión anterior queda únicamente como histórico/sustituida conforme a la función de base de datos existente.
- La subida se refresca primero de forma optimista en pantalla y después se reconcilia con Supabase, evitando estados visuales obsoletos por latencia.
- Se evita volver a ejecutar `showModal()` sobre un diálogo documental que ya está abierto, eliminando una posible interrupción del refresco.
- Los selectores de archivo y subtipo se resuelven dentro del formulario concreto que disparó la acción, evitando tomar controles de otra versión del mismo requisito.

### Base de datos
- V56 no requiere migración SQL. Continúa utilizando la lógica de versionado documental introducida en las migraciones 013 y 014.

## V55 - 2026-09-28

### Documentación familiar responsive y navegación simplificada
- Corrige los formularios de subida de documentación para impedir solapamientos entre selector de archivo, nombre del fichero y botón **Subir**.
- En móvil/tablet, `Tipo de documento`, selector de archivo y botón se apilan en una sola columna; en escritorio solo comparten fila cuando hay ancho suficiente.
- Los botones **Ya he realizado la autorización en RFFM** y **Ya he realizado la firma en RFFM** pasan a ancho disponible, permiten salto de línea y mantienen tamaño táctil cómodo.
- Los nombres de archivo largos ya no invaden botones ni otras columnas.
- Se elimina **Jugadores** del menú inferior de Familia porque actualmente duplicaba exactamente el contenido de **Inicio**. El menú queda en **Inicio | Perfil**.
- La ficha de cada jugador sigue siendo accesible desde Inicio y conserva sus pestañas internas `Resumen | Datos | Documentos | RRMM | Inscripción`.
- Sin cambios de base de datos ni migraciones.

## V55 — Estado visible de documentos aportados
- La vista Familia distingue de forma robusta entre documento pendiente sin archivo y documento ya aportado pendiente de revisión.
- Tras una subida correcta, se muestra nombre de archivo, estado **Aportado · pendiente de revisión**, botón **Ver documento** y **Sustituir documento**.
- Mientras el club no valide, la familia puede reemplazar el archivo.
- Los documentos validados continúan bloqueados salvo solicitud de nueva versión por el club.
- Se añade una salvaguarda de render: si existe un documento activo para el requisito, la interfaz lo trata como aportado aunque el estado del requisito llegue momentáneamente desfasado.
- Sin cambios de base de datos.

## V53 - 2026-09-28

### Simplificación de navegación en Familia
- Se elimina **Documentos** del menú inferior de Familia para evitar una navegación redundante.
- El menú inferior queda en **Inicio | Jugadores | Perfil**, más limpio y usable en móvil.
- La documentación se gestiona únicamente desde **Jugadores → ficha del jugador → Documentos**, manteniendo el contexto del jugador.
- Se retira de la interfaz la antigua vista global de documentación familiar; el gestor documental de la ficha permanece operativo.
- La barra inferior se adapta a tres opciones y conserva el comportamiento responsive.
- Versionado visible e interno alineado a V53.
- Sin cambios de base de datos ni migraciones.

## V52 - 2026-09-28

### Corrección crítica: acceso a documentación de Familia
- Restaurado en `index.html` el diálogo `documentModal`, que se había eliminado accidentalmente durante el rediseño por pestañas de V43.
- Esta era la causa raíz por la que **Gestionar documentación** y **Abrir documentación** no hacían nada en Chrome ni Safari: el JavaScript intentaba escribir en elementos del gestor documental que ya no existían en el DOM.
- Se mantiene una única vista documental compartida desde la ficha del jugador y desde el menú global **Documentos**.
- Añadidas comprobaciones defensivas: si el panel documental faltase en una versión futura, se mostrará un error explícito en lugar de fallar silenciosamente.
- Sin cambios de base de datos.

# V51 — Corrección de acceso a documentación de Familia

## Cambios V51
- Corrige los botones **Gestionar documentación** y **Abrir documentación** de la vista Familia.
- El acceso al gestor documental se enlaza mediante delegación global temprana, por lo que ya no depende de que terminen de inicializarse otros controles de la aplicación.
- Se añade una salvaguarda directa en ambos botones para soportar rerenders dinámicos de la ficha y del listado global de Documentos.
- Se mantiene la simplificación introducida en V50: la vista global **Documentos** no duplica la ficha completa del jugador.
- Sin cambios de esquema ni migraciones SQL.

# C.D. Los Yébenes San Bruno — Gestión de inscripciones y fichas

## V50 — Navegación Familia y documentación sin redundancias (28/09/2026)

### Cambios funcionales
- Se corrige el acceso a documentación desde Familia: tanto **Gestionar documentación** en la ficha del jugador como **Abrir documentación** en la vista global abren el mismo gestor documental.
- Se centraliza el evento mediante delegación sobre la vista Familia para evitar botones sin respuesta tras rerenders dinámicos.
- La opción inferior **Documentos** pasa a ser una vista específica: oculta temporalmente el bloque completo de fichas de jugadores y el resumen familiar para evitar mostrar dos veces la misma información.
- En la vista Documentos solo se muestra el listado documental por jugador con progreso y acceso al gestor.
- Al volver a **Inicio** o **Jugadores** se restaura la ficha completa con sus pestañas.
- El hero de Familia adapta título y descripción cuando se entra en Documentos.
- Se mantiene una única fuente de detalle documental (`openDocumentManager`) independientemente del punto de entrada.

### Cambios técnicos
- `APP_VERSION` y `YEBENES_APP_VERSION` pasan a 50.
- Cache-busting de `styles.css` y `app.js` actualizado a `?v=50`.
- `version.json` actualizado a 50.
- No requiere migración SQL.

## V49 - 2026-09-28

- La pestaña **Economía mantiene una alerta mientras la inscripción no esté abonada al 100 %**, aunque exista fraccionamiento Cluber validado.
- La alerta económica es **roja** cuando la situación económica bloquea la tramitación de la ficha.
- La alerta económica es **ámbar** cuando todavía queda saldo pendiente pero el fraccionamiento/domiciliación Cluber ha sido validado y, por tanto, la ficha está habilitada para tramitarse.
- La alerta desaparece únicamente cuando el pago está completado al 100 % o el equipo está configurado como pago no requerido.
- Se elimina de la ficha individual del jugador el bloque **Conciliación Cluber**. La conciliación/importación será un proceso masivo de backoffice para Club/Administrador y se implementará más adelante como opción independiente de menú.
- Se mantiene en la ficha individual la información necesaria para cada jugador: IDs Cluber, estado económico, validación/revocación de fraccionamiento y histórico de pagos.
- El registro manual continúa limitado a **Efectivo**. El modelo de datos conserva otros métodos para futuras activaciones sin migraciones destructivas.
- Sin cambios de base de datos.

## V47 — 28/09/2026 — Política de cobros y Cluber

### Operativa actual
- **Registro manual:** únicamente efectivo.
- **Cluber:** los cobros no se registran manualmente; se incorporarán mediante conciliación de fichero exportado o API cuando esté disponible.
- **Fraccionamiento Cluber:** el Club/Administrador puede seguir validando manualmente que la domiciliación de cuotas está correctamente configurada. Esa validación puede habilitar la ficha aunque el importe total aún no esté cobrado.
- Los pagos Cluber previamente registrados durante pruebas permanecen en el histórico; V47 no altera ni elimina datos existentes.

### Parametrización
`PAYMENT_FEATURES` mantiene separada la política operativa de la estructura de datos:
- `efectivo`: habilitado;
- otros medios manuales: deshabilitados;
- tarjeta: deshabilitada;
- importación Cluber: todavía deshabilitada.

Esto permite activar nuevas formas de cobro en el futuro sin eliminar la estructura económica existente. Si una futura forma de pago requiere un código específico nuevo en PostgreSQL, se realizará entonces la migración correspondiente.

### Compatibilidad técnica
La marca visible se escribe **Cluber**. Los nombres técnicos históricos de la migración 016 (`vinculos_clubber`, `validar_fraccionamiento_clubber`, etc.) no se renombran en V47 para evitar una migración destructiva o innecesaria.

## V45 — 28/09/2026 — Responsive mobile-first y alertas de pestaña corregidas

### Corrección funcional
- La alerta roja de la pestaña **Datos** ya no depende de que exista una asignación de equipo.
- **Datos** solo muestra alerta cuando los datos personales todavía no han sido validados por el club, reutilizando la misma regla que el requisito `Datos personales validados` del motor de preparación federativa.
- La falta de equipo queda representada únicamente en el requisito de equipo correspondiente y no contamina la pestaña Datos.

### Consolidación responsive
- La ficha de jugador de Club/Administrador pasa a comportamiento **mobile-first**.
- En <=720 px ocupa el viewport útil completo, sin scroll horizontal global y con scroll vertical interno.
- Cabecera y botón cerrar permanecen accesibles; la barra de pestañas queda sticky y es desplazable horizontalmente.
- Pestañas y controles tienen altura táctil mínima aproximada de 44 px.
- Resúmenes, requisitos, formularios, acciones y economía se apilan a una sola columna en móvil.
- Botones principales pasan a ancho completo cuando el espacio es reducido.
- Textos largos, históricos y estados pueden envolver sin ensanchar la ficha.
- El mismo criterio de controles táctiles, formularios apilados y ausencia de scroll horizontal se extiende a fichas de Familia y al resto de diálogos.

### Base de datos
- V45 no requiere migración. La última migración funcional sigue siendo la **016**.

## V44 — Corrección de maquetación de la ficha por pestañas

- Corrige el desbordamiento horizontal de la ficha de jugador en Club/Administrador introducido en V43.
- El diálogo de la ficha puede crecer hasta 980 px en escritorio y se adapta al ancho útil de la ventana.
- El contenido interno usa el ancho real del diálogo, evitando que paneles, cabecera y pestañas queden desplazados o recortados.
- Las pestañas mantienen desplazamiento horizontal propio cuando no caben, sin desplazar el contenido completo de la ficha.
- Mejora adicional de comportamiento responsive en pantallas estrechas.
- Sin cambios de base de datos ni migraciones.


Prototipo web de gestión del club para la temporada 2026/2027. Frontend estático publicado en GitHub Pages y backend en Supabase (Auth, PostgreSQL, RLS, Storage y Edge Functions).

**Versión actual: V61 — 29/09/2026**

## Estado funcional actual

- Autenticación real con Supabase Auth y perfiles/roles acumulables.
- Roles: Administrador, Club, Entrenador, Tutor/Familia y Jugador.
- Alta de Tutor/Familia y de Jugador adulto; alta de menores por su tutor.
- Modelo con UUID, temporadas, categorías, equipos, jugadores, representaciones e inscripciones.
- 23 equipos reales 2026/2027 cargados en PostgreSQL.
- Fichas del club, estados, histórico, devolución a familia, activo/inactivo y asignación a equipo.
- RRMM real: histórico, vigencia, avisos <=90 días, citas, modificación/cancelación y notificaciones.
- Notificaciones de citas mediante cola + Supabase Edge Function + Mailtrap Sandbox en desarrollo.
- Documentación federativa privada en Supabase Storage con checklist por inscripción y revisión Club/Admin.
- Service Worker desactivado durante desarrollo rápido. Debe reactivarse cuando exista una versión estable.

## Trazabilidad de versiones

### V49 — 28/09/2026

- Corrige la ficha de **Estructura → Equipo**: vuelven a funcionar **Guardar equipo**, **Cancelar** y la **X** de cierre.
- Causa raíz: el JavaScript se detenía al intentar enlazar controles legacy de alta de usuarios de club que ya no existen en el HTML actual, antes de registrar los eventos del modal de equipo.
- Los listeners legacy pasan a inicializarse de forma defensiva y el propio `openTeamEdit()` registra además los controles críticos del modal de equipo como salvaguarda.
- Sin cambios de base de datos ni migraciones.


| Versión | Fecha | BD / backend | Cambios principales |
|---|---|---|---|
| V60 | 29/09/2026 | Sin migración | Perfil Entrenador restringido a sus equipos, sin Economía, consultas operativas y coherencia Datos/listado. |
| V61 | 29/09/2026 | 021 | Administración integral de Personas, perfiles de acceso, baja lógica, vínculo Auth y relaciones derivadas. |
| V59 | 28/09/2026 | Migración 017 | Entrenadores reales, asignaciones por equipo, licencia/curso delegado, contadores y notificaciones RRMM. |
| V1 modelo | 24/09/2026 | Modelo de datos V1 | Modelo relacional congelado; adopción de UUID como identificadores. |
| V20 | 24/09/2026 | Supabase Auth/RLS | Primer login real contra Supabase y resolución Persona → Roles. |
| V21 | 25/09/2026 | — | Corrige el error de login por uso de `event.currentTarget` tras un `await`. |
| V22–V24 | 25/09/2026 | Migración 005 | Estructura real desde PostgreSQL; 23 equipos 2026/2027 y modalidad F7/F11. |
| V25–V26 | 25/09/2026 | Migraciones 006–007 | Alta real de Tutor/Jugador adulto y menores. Confirmación y reenvío de email. |
| V27 | 25/09/2026 | Migraciones 008–009 | Fichas reales desde Supabase; revisión, devolución, edición familiar, estados y asignación de equipo. |
| V28–V29 | 25/09/2026 | — | RRMM real; histórico y aviso de vencimiento. V29 corrige cache-busting de recursos. |
| V30 | 25/09/2026 | Migración 010 | Contadores RRMM excluyentes y gestión de citas; cola de notificaciones. |
| V31 | 25/09/2026 | Migración 011 + Edge Function v1 | Modificar/cancelar cita, trazabilidad y primer envío backend a Mailtrap. |
| V32 | 25/09/2026 | Migración 012 + Edge Function v2 | Bloqueo anti-doble clic, notificaciones robustas, cuerpo completo y reintento ante 429. |
| V33 | 25/09/2026 | Migración 013 | Documentación federativa RFFM en Storage privado; checklist y validación/rechazo. |
| **V34** | **25/09/2026** | Sin migración nueva | Mejora UX documental: tarjeta de documento aportado/validado, sustitución bajo demanda, rechazo visible con motivo y acción secundaria para cambiar una validación. README acumulativo reconstruido. |
| **V35** | **25/09/2026** | Migración 014 | Bloqueo de documentos validados, solicitud de nueva versión por Club/Admin, retorno automático a pendiente al aportar corrección y nuevo histórico documental. |
| **V36** | **25/09/2026** | Migración 015 | Progreso documental real y declaración por Familia/Jugador de autorización/firma RFFM realizada, pendiente de verificación por el club. |
| **V37** | **25/09/2026** | Sin migración | KPIs clicables como filtros rápidos en Fichas y RRMM. |
| **V38** | **28/09/2026** | Sin migración | El RRMM vigente pasa a formar parte explícita de la ficha y del cálculo de preparación; nuevo progreso integral de requisitos y bloqueo de Listo para federar. |
| **V39** | **28/09/2026** | Migración 016 | Módulo económico por equipo/temporada, pagos, Cluber, fraccionamiento validado y pago como quinto requisito bloqueante de la ficha. |
| **V40** | **28/09/2026** | Sin migración | Estructura unificada por equipo: datos deportivos y económicos en un único listado/ficha. |
| **V41** | **28/09/2026** | Sin migración | Ordenación de Estructura por categoría de menor a mayor edad: Chupetín, Prebenjamín, Benjamín, Alevín, Infantil, Cadete, Juvenil y Senior; dentro de cada categoría, orden natural por nombre de equipo. |
| **V42** | **28/09/2026** | Sin migración | Corrige la apertura de Gestión de pago/Cluber desde la ficha del jugador: evita diálogos modales anidados, permite registrar cobros parciales/totales y vuelve a la ficha al cerrar Economía. |
| **V43** | **28/09/2026** | Sin migración | Ficha de jugador por pestañas con alertas contextuales; Economía integrada en la ficha. |
| **V44** | **28/09/2026** | Sin migración | Corrige maquetación y desbordamientos de la ficha por pestañas. |
| **V45** | **28/09/2026** | Sin migración | Consolidación responsive/mobile-first de fichas y controles táctiles. |
| **V46** | **28/09/2026** | Sin migración | Corrige alertas de pestañas; Datos alerta solo si faltan datos validados o equipo. |
| **V47** | **28/09/2026** | Sin migración | Cobro manual solo en efectivo; Cluber reservado a conciliación/importación futura; parametrización de medios de pago. |
| **V48** | **28/09/2026** | Sin migración | Alerta económica persiste hasta pago 100 %; ámbar si el fraccionamiento Cluber habilita la ficha con saldo pendiente; conciliación Cluber retirada de la ficha individual y reservada a backoffice masivo futuro. |

## V43 · 28/09/2026 · Fichas por pestañas y alertas contextuales

- La ficha de jugador para Club/Administrador se reorganiza en **Resumen, Datos, Documentación, RRMM, Economía e Histórico**.
- Las pestañas muestran alerta roja cuando existe un bloqueo que requiere atención y alerta ámbar para RRMM vigente que vence en <=90 días.
- El resumen de preparación es navegable: pulsar Datos/Equipo, Documentación, RRMM o Pago abre directamente la pestaña correspondiente.
- **Economía queda integrada dentro de la propia ficha**, eliminando el diálogo secundario que provocaba el fallo de `Gestionar pago / Cluber`.
- La ficha de Familia/Jugador adopta el mismo lenguaje visual, simplificado a **Resumen, Datos, Documentos, RRMM e Inscripción**. Las alertas de Familia se reservan a tareas que puede resolver o debe conocer el tutor/jugador; la falta de equipo no se presenta como tarea familiar.
- Se mantiene el patrón global de diseño: **listados = KPIs + filtros + tabla; fichas = pestañas + resumen + alertas contextuales**.
- Sin cambios de base de datos. Se mantiene migración 016 como última migración funcional.

## V42 — 28/09/2026 — Sin migración

### Corrección de gestión económica desde la ficha
- Corrige el botón **Gestionar pago / Cluber** de la ficha de Club/Administrador, que podía no abrir el formulario económico.
- La causa era la apertura de un segundo `dialog.showModal()` mientras la ficha del jugador seguía abierta como diálogo modal; el comportamiento no es consistente entre navegadores.
- Al entrar en Economía, V42 cierra temporalmente la ficha del jugador y abre la gestión económica como único modal activo.
- Al cerrar Economía (botón X o tecla Escape) se reabre automáticamente la ficha del mismo jugador.
- Se mantiene el formulario económico; desde V47 el alta manual de cobros queda limitada a efectivo. Se conservan IDs Cluber, referencias, histórico y validación/revocación de fraccionamiento Cluber.
- Si por cualquier motivo el diálogo económico no pudiera abrirse, ahora se informa al usuario en lugar de fallar silenciosamente.

### Versionado
- Se corrige también `window.YEBENES_APP_VERSION`, que había quedado rezagado respecto al número visible de release.
- `index.html`, `app.js`, `version.json`, CSS y JS quedan alineados en **V42**.

### Base de datos
- V42 no requiere nueva migración. Continúa utilizando la **migración 016** para configuración económica, pagos y Cluber.

## V41 — 28/09/2026 — Sin migración

### Ordenación deportiva de Estructura
- El listado único de equipos se ordena por la edad de la categoría, de menor a mayor: **Chupetín → Prebenjamín → Benjamín → Alevín → Infantil → Cadete → Juvenil → Senior**.
- El orden se apoya en el campo maestro `categorias.orden` de PostgreSQL, por lo que no depende del nombre textual de la categoría.
- Dentro de una misma categoría se aplica orden natural por nombre de equipo (`A`, `B`, `C`, etc.).
- El mismo criterio se conserva como fallback en el modo local del prototipo.

### Base de datos
- V41 no requiere migración.
- Reutiliza `categorias.orden`, ya cargado en el Modelo de Datos V1.

## V40 — 28/09/2026 — Sin migración

### Estructura unificada por equipo
- Se elimina de **Estructura** el segundo listado independiente de configuración económica.
- La tabla de equipos pasa a mostrar en una única vista los datos deportivos y económicos de cada equipo.
- Nuevas columnas visibles: importe de inscripción, fraccionamiento Cluber y requisito de pago para ficha, junto con categoría, modalidad, jugadores, entrenadores y estado.
- Cada fila de equipo es navegable/clicable y abre una única ficha de edición.

### Ficha única de equipo
- La ficha reúne **Datos deportivos** y **Configuración económica**.
- Datos deportivos editables por Administrador: nombre, categoría, código, modalidad, género y estado activo/inactivo.
- Datos económicos editables por Club y Administrador: importe de inscripción, admisión de fraccionamiento Cluber, requisito de pago para tramitar ficha y observaciones.
- El perfil Club puede consultar los datos deportivos pero no modificarlos; sí puede gestionar la configuración económica.
- La configuración sigue perteneciendo a `equipo + temporada`, conservando el modelo histórico ya establecido.

### UX
- Se elimina la duplicidad conceptual `Equipos / Economía` dentro de Estructura.
- La fila muestra `Economía pendiente` cuando el equipo está activo pero su configuración económica requerida aún no está completa.
- La edición se realiza desde un único punto, reduciendo navegación y riesgo de inconsistencias.

### Base de datos
- V40 no requiere migración.
- Reutiliza `equipos`, `configuracion_economica_equipo` y la RPC `configurar_economia_equipo` de la migración 016.


---

## V39 — 28/09/2026 — Migración 016

### Configuración económica por equipo y temporada
- Club y Administrador pueden definir el **importe total de inscripción** para cada equipo de la temporada.
- Se configura si el equipo admite **fraccionamiento mediante Cluber** y si el pago es requisito para tramitar la ficha.
- La configuración queda ligada a `equipo + temporada`, de modo que puede cambiar en temporadas posteriores sin alterar el modelo histórico.
- Por defecto no se activa todavía ninguna excepción: Senior A se trata igual que el resto hasta que se decida lo contrario.

### Situación económica de cada inscripción
- Cada inscripción mantiene importe total, importe cobrado, estado económico y condición **Apto para ficha**.
- Estados operativos: `pendiente`, `parcial`, `pagado` y movimientos anulados/devueltos en histórico.
- El modelo admite históricamente `efectivo`, `clubber` y `otro`; desde V47 la interfaz solo permite registrar manualmente **efectivo**. Los pagos Cluber se reservan a conciliación/importación.
- Un pago solo figura como **Pagado** cuando la suma cobrada alcanza el 100 % del importe de inscripción.

### Fraccionamiento Cluber
- El club puede marcar que ha verificado en Cluber la domiciliación/fraccionamiento de las cuotas.
- Una inscripción con cobro parcial puede quedar **habilitada para tramitar ficha** cuando el fraccionamiento Cluber está validado y el equipo lo admite.
- Se diferencia expresamente `pagado al 100 %` de `habilitado para ficha por fraccionamiento validado`.
- La validación queda fechada y asociada al usuario Club/Administrador que la realizó.

### IDs Cluber
- Se pueden registrar el **ID Cluber de deportista** y el **ID Cluber del tutor**.
- Los IDs se almacenan en una entidad separada para mantenerlos fuera del acceso del perfil Entrenador.
- El modelo queda preparado para una futura API/webhook de Cluber sin necesidad de rediseñar la ficha.

### Motor de preparación federativa
El cálculo de **Preparación para tramitar ficha** pasa de 4 a 5 requisitos:
1. Datos personales validados.
2. Equipo asignado.
3. Documentación RFFM al 100 %.
4. Reconocimiento médico vigente.
5. Inscripción económicamente habilitada.

- `Listo para federar` y `Ficha tramitada` quedan bloqueados si el quinto requisito no está cumplido.
- El contador **Completos** y su filtro rápido utilizan también el nuevo requisito económico.
- Se añade el KPI/filtro rápido **Pago pendiente** en Fichas.

### UX
- La ficha de Club/Administrador incorpora un bloque **Situación económica**.
- Desde la ficha se pueden registrar cobros **en efectivo**, guardar IDs Cluber y validar/revocar el fraccionamiento. Los pagos Cluber no se introducen manualmente desde V47.
- Estructura incorpora una tabla específica para configurar importes y reglas económicas por equipo.
- Familia/Jugador ve el estado económico dentro del checklist de su inscripción.

### Base de datos
- **Migración 016:** `016_economia_inscripcion_clubber.sql`.
- Nuevas tablas:
  - `configuracion_economica_equipo`;
  - `situacion_economica_inscripcion`;
  - `pagos_inscripcion`;
  - `vinculos_clubber`.
- Nuevas RPC principales:
  - `configurar_economia_equipo`;
  - `registrar_pago_inscripcion`;
  - `anular_pago_inscripcion`;
  - `validar_fraccionamiento_clubber`;
  - `actualizar_vinculos_clubber`.

---

## V38 — 28/09/2026 — Sin migración

### Reconocimiento médico integrado en la ficha
- La ficha del Club/Administrador muestra de forma explícita el estado del RRMM y su fecha de validez.
- Un RRMM `Vigente >90 días` se muestra en verde.
- Un RRMM que `Vence <=90 días` se muestra en ámbar pero sigue siendo válido para tramitar.
- `Vencido` o `Sin RRMM` se muestran en rojo y bloquean `Listo para federar`.
- Familia/Jugador ve también el estado RRMM dentro del checklist de su ficha.

### Preparación integral de la ficha
Se incorpora un bloque **Preparación para tramitar ficha** con porcentaje y cuatro requisitos actualmente implantados:
1. Datos personales validados por el club.
2. Equipo asignado.
3. Documentación RFFM al 100 %.
4. Reconocimiento médico vigente.

- El indicador muestra `X de 4 requisitos cumplidos` y una barra de progreso.
- El contador superior **Completos** pasa a contar jugadores que cumplen realmente los cuatro requisitos, no solo un estado manual del workflow.
- El filtro rápido `Completos` utiliza el mismo criterio.
- `Listo para federar` y `Ficha tramitada` quedan bloqueados si falta cualquiera de esos requisitos.
- El pago de inscripción queda señalado como futuro quinto requisito cuando se implemente el módulo económico/Cluber.

### Base de datos
- V38 no requiere migración. Usa los datos ya existentes de inscripciones, asignaciones, requisitos documentales y reconocimientos médicos.


---

## V37 — 25/09/2026 — Sin migración

### Filtros rápidos desde indicadores KPI
- Las tarjetas numéricas de **Fichas** pasan a ser filtros rápidos clicables: Jugadores, Completos, Documentos pendientes, Por revisar, RRMM ≤90 días y Mayoría de edad ≤30 días.
- Las tarjetas de **RRMM** también filtran el listado: Jugadores, Vigente >90 días, Vence ≤90 días y Vencidos/sin RRMM.
- El filtro rápido se combina con búsqueda, categoría, activo/inactivo y estado existentes.
- La tarjeta activa queda resaltada y se muestra una etiqueta de filtro sobre la tabla.
- Pulsar de nuevo la tarjeta activa, la tarjeta `Jugadores` o la `×` de la etiqueta elimina el filtro rápido.
- Se añade soporte de teclado (Enter/Espacio) para las tarjetas KPI.

### Base de datos
- V37 no requiere migración.


---

## V36 — 25/09/2026 — Migración 015

### Progreso documental RFFM
- Se incorpora un indicador gráfico de porcentaje de documentación completada.
- El porcentaje se calcula **solo con requisitos obligatorios validados por el club**; un documento meramente aportado o un paso comunicado por la familia todavía no suma como completado.
- Se muestra el porcentaje junto con el detalle `X de Y requisitos validados` en:
  - resumen de Documentos de Familia/Jugador;
  - modal de gestión documental;
  - ficha del Club/Administrador;
  - listado de Fichas.
- La documentación se considera completa únicamente al alcanzar el 100% de requisitos obligatorios validados.

### Autorización del tutor y firma online RFFM
- Se mantiene el criterio de no duplicar en la aplicación procesos de firma que se realizan en el circuito oficial de la RFFM.
- Para los requisitos sin archivo (`autorizacion_tutor` y `firma_rffm`), Familia/Jugador puede comunicar: **“Ya lo he realizado en RFFM”**.
- Esa comunicación cambia el requisito a **Comunicado · pendiente de verificación**; no equivale a una validación automática.
- Club/Administrador dispone entonces de:
  - **Verificar y validar**;
  - **No verificado**, con motivo obligatorio.
- Si el club no puede verificarlo, Familia/Jugador ve el motivo y puede comunicar de nuevo que el paso ha sido subsanado/realizado.
- Los requisitos ya validados permanecen bloqueados para Familia/Jugador y solo Club/Administrador puede cambiar su validación.

### Seguridad y trazabilidad
- La transición de “realizado en RFFM” se ejecuta mediante RPC `declarar_requisito_rffm_realizado` con `SECURITY DEFINER` y comprobación de representación activa o autorrepresentación.
- El backend impide que Club/Administrador valide un requisito externo si Familia/Jugador no lo ha comunicado previamente como realizado.
- Cada comunicación queda registrada en `historial_requisitos_federativos` con usuario y fecha.

### Base de datos
- **Migración 015:** `015_declaracion_familia_rffm_y_progreso.sql`.
- Nuevo estado de requisito: `declarado_realizado`.
- Nuevos campos:
  - `declarado_realizado_at`;
  - `declarado_realizado_por`.
- Nueva función:
  - `declarar_requisito_rffm_realizado(uuid)`.

### Pendiente relacionado
- Si la RFFM habilita en el futuro una API/webhook para consultar autorización/firma de licencia, sustituir la verificación manual por consulta automática manteniendo el mismo modelo de estados.


---

## V35 — 25/09/2026 — Migración 014

### Documentación federativa: bloqueo tras validación
- Un documento **validado por Club/Administrador queda bloqueado para Familia/Jugador**.
- La familia puede consultar el archivo validado, pero ya no puede sustituirlo unilateralmente.
- Club/Administrador dispone de **Solicitar nueva versión**, con motivo obligatorio.
- Mientras existe una solicitud de nueva versión, el documento validado anterior se conserva y sigue siendo consultable como última versión aceptada.
- Cuando la familia aporta la nueva versión, el requisito pasa automáticamente a **Aportado · pendiente de revisión**.
- Un documento rechazado que se corrige también vuelve automáticamente a **Aportado · pendiente de revisión**; el rechazo anterior deja de ser el estado vigente.
- Los documentos pendientes de revisión pueden sustituirse por la familia antes de que el club los valide.
- Un requisito rechazado no puede ser validado de nuevo sin que exista una nueva versión aportada.

### Trazabilidad
- Se crea `historial_requisitos_federativos` para conservar las transiciones principales: aportación, corrección, validación, rechazo y solicitud/aportación de nueva versión.
- La versión validada anterior no se marca como sustituida hasta que se aporta realmente un nuevo archivo.

### UX
- Familia: documento validado muestra solo `Ver documento` y la indicación de que está bloqueado.
- Familia: solicitud de nueva versión muestra el motivo del club, permite ver la versión validada anterior y aportar el nuevo archivo.
- Administrador/Club: documentos validados con archivo muestran `Solicitar nueva versión`; los rechazados quedan a la espera de corrección.

### Base de datos
- **Migración 014:** `014_documentos_validados_bloqueados.sql`.

---

## V34 — detalle

### Familia / Jugador
- Tras subir un archivo ya no permanece abierto el formulario de carga.
- `Aportado`: tarjeta **Documento aportado · Pendiente de revisión** con `Ver documento` y `Sustituir`.
- `Validado`: tarjeta **Validado por el club**, con acceso al archivo y sustitución deliberada bajo demanda.
- `Rechazado`: el motivo del club se muestra destacado y se ofrece directamente **Aportar documento corregido**.
- El selector de archivo solo aparece cuando realmente es necesario aportar/sustituir un documento.

### Club / Administrador
- El rechazo sigue exigiendo motivo obligatorio.
- Un requisito validado ya no muestra `Rechazar` como acción principal.
- Se muestra `Cambiar validación`; exige motivo y confirmación antes de pasar un requisito validado a rechazado.
- El motivo queda visible en la ficha para facilitar la corrección por la familia.

## Migraciones aplicadas

- 001–004: esquema base, maestros, seguridad/RLS y roles.
- 005: equipos reales 2026/2027 y modalidad.
- 006: altas controladas de perfiles y menores.
- 007: inscripción del jugador adulto.
- 008: corrección de ambigüedad en `registrar_mi_perfil`.
- 009: actualización segura de menor representado.
- 010: citas RRMM y cola de notificaciones.
- 011: edición/cancelación de citas y trazabilidad.
- 012: robustez/idempotencia de notificaciones RRMM.
- 013: requisitos y documentos federativos + Storage privado.
- 014: bloqueo de documentos validados, solicitud de nueva versión e histórico de requisitos.
- 015: declaración de autorización/firma RFFM por familia/jugador y progreso documental.
- 016: configuración económica por equipo/temporada, pagos, situación económica e IDs Cluber.

## Edge Functions

### SEC-NOTIF-A — candidata 17/12/2026 (NO desplegada)

- `procesar-notificaciones` acepta solo `POST` interno con `x-cron-secret` válido; la autorización se valida antes de cargar service_role, leer tablas o preparar SMTP. Las llamadas JWT de usuarios dejan de estar admitidas.
- El frontend deja de invocar directamente la Edge Function al iniciar sesión, restaurar sesión o guardar datos. Las RPC de negocio conservan su responsabilidad de encolar notificaciones; la UI informa de registro y procesamiento automático, **no** de envío inmediato.
- PRECONDICIÓN DE DESPLIEGUE: acreditar primero un programador autónomo para TEST, su secreto de llamada, su aislamiento Mailtrap y el circuito cola -> Cron -> Edge -> SMTP. En DEMO se conserva el Cron existente, sin crear otro. No desplegar la candidata antes de superar el gate de TEST.
- SEC-NOTIF-B sigue pendiente: el selector actual no reserva filas atómicamente ni recupera automáticamente las filas en estado `error`. Un HTTP 200 del Cron no certifica ausencia de duplicados ni política de reintentos.
- Supabase Auth utiliza su SMTP propio; no depende de esta Edge Function. No almacenar credenciales en el repositorio.

### `procesar-notificaciones` — V2
Procesa `notificaciones_salida` desde backend, usa Mailtrap Sandbox durante desarrollo, actualiza `enviado_at`, intentos y errores y trata los 429 como reintentables.

Secrets de desarrollo:
- `MAILTRAP_API_TOKEN`
- `MAILTRAP_INBOX_ID`

No deben almacenarse secretos en GitHub ni en el frontend.

## Requisitos pendientes / backlog

### P0 antes de producción
- Sustituir Mailtrap por proveedor SMTP de producción con `losyebenessanbruno.es` y SPF/DKIM/DMARC.
- Reactivar y estabilizar Service Worker/PWA cuando el ciclo de releases deje de ser tan frecuente.
- Investigar/acordar con Cluber API/webhook para automatizar IDs de deportista/tutor, historial de pagos, estado de cargos y validación de fraccionamientos. La V39 deja preparado el modelo para sustituir la validación manual por integración automática.

### Funcional
- Completar circuito documental RFFM y reglas por categoría/temporada.
- Gestión de entrenadores reales por equipo, primer/segundo entrenador, vigencia, licencia y curso de delegado.
- Notificar citas RRMM también a entrenadores activos del equipo cuando existan asignaciones reales.
- Recordatorio automático de cita RRMM 48 h antes.
- Configuración de importes y reglas económicas desde perfiles Club/Administrador.
- Excepción económica de Senior A: identificada, todavía no activada; por ahora todos los equipos se tratan igual.

## Seguridad

- Frontend: solo Publishable key de Supabase.
- RLS habilitado sobre datos operativos.
- Documentación federativa en bucket privado con URLs firmadas temporales.
- Secretos y envío de correo únicamente en backend/Edge Functions.
- No exponer `service_role`, JWT secret, contraseña PostgreSQL ni tokens de Mailtrap.

---


## V93.7.1 — diagnóstico dirigido de destrucción de sesión

- Instrumenta todas las rutas de `signOut` con motivo (`SIGNOUT_REQUESTED`, `SIGNOUT_COMPLETED`, `SIGNOUT_THROWN`).
- Registra aparición/desaparición de la clave de sesión Supabase y eventos `storage`, sin guardar tokens ni credenciales.
- Corrige el identificador temprano `YEBENES_APP_VERSION` del `index.html`, que había quedado obsoleto en 93.5, para que el detector previo al arranque compare contra 93.7.1.
- No cambia la política funcional 12 h / 7 días de V93.7.


## V94.1.4 — estabilización de revalidación de roles y despertar por interacción

- La revalidación de sesión registra `REVALIDATE_ROLES` con el rol previo y los perfiles recuperados.
- Si el perfil activo parece desaparecer, se realiza una segunda lectura de identidad antes de aplicar el cambio; `REVALIDATE_ROLES_CONFIRMED` deja trazabilidad de ambas lecturas.
- El primer gesto tras el umbral de inactividad se dedica exclusivamente a revalidar la sesión. El `click` asociado se consume para impedir que una reconstrucción de navegación pueda activar accidentalmente otro control, incluido Cerrar sesión.
- Se añaden los eventos diagnósticos `IDLE_WAKE_REVALIDATION` e `IDLE_WAKE_CLICK_SUPPRESSED`.
- No modifica workflows, datasets, Edge Functions ni esquema Supabase.


## V94.2.1 — refresco silencioso de Fichas al recuperar foco

- La revalidación de sesión mantiene visible la tabla de Fichas mientras actualiza datos desde Supabase.
- `renderRemoteClub({silent:true})` evita sustituir temporalmente la tabla por el mensaje de carga durante `refreshHotContextPreservingNavigation()`.
- Si una recarga silenciosa falla temporalmente, se conserva el contenido ya visible y el error queda en consola; las cargas explícitas mantienen el mensaje de carga/error habitual.
- No modifica la lógica Auth/revalidación de roles validada en V94.1.4.


## V94.2.1 - paginación común de listados
- Paginación cliente en Fichas, RRMM, Entrenadores y Personas.
- Tamaño global persistente: 25 / 50 / 100 (50 por defecto).
- Filtros y búsquedas se aplican antes de paginar y reinician a página 1.
- Mantiene el refresco silencioso de Fichas introducido en V94.2.


### V94.3 - paginacion accesible desde ambos extremos del listado
- Controles superiores compactos en Fichas, RRMM, Entrenadores y Personas.
- Selector global 25/50/100 disponible antes de recorrer la tabla.
- Navegacion de paginas sincronizada arriba y abajo.
- Al cambiar de pagina, el foco visual vuelve al inicio del listado mediante scroll suave.
- La barra inferior conserva el rango mostrado y la navegacion para continuar al terminar de revisar la pagina.


### V94.3
- Paginacion local instantanea en Personas: los cambios de pagina reutilizan filas preparadas en memoria y no repiten consultas Supabase.
- Proteccion comun contra doble clic durante transiciones de paginacion.


### V94.3.2 - scroll coherente y primera carga de Personas optimizada
- Paginador superior conserva el scroll; el inferior vuelve al inicio del listado.
- Entrar explicitamente en un listado posiciona su inicio; refresh silencioso no mueve el scroll.
- Personas sigue siendo exclusiva de Administrador y elimina el patron N+1 de relaciones mediante consultas batch.
- Sin cambios de esquema, RRMM, Auth, workflows ni TEST-S.

### V94.3.2 - Familia silenciosa y teléfono propio
- Familia/Jugador conserva las fichas visibles durante revalidaciones por foco/visibilidad; la primera carga sigue mostrando estado de carga.
- Las cargas concurrentes de Familia se deduplican para evitar dobles consultas por eventos focus/visibilitychange cercanos.
- Perfil > Mi perfil permite editar el teléfono de la Persona autenticada; tras guardar se rehidrata identidad y se refresca Familia silenciosamente.



## V94.3.3
- Familia/Jugador: separa telefono propio del jugador del telefono del tutor.
- Los datos federativos exigibles quedan bloqueados para Familia tras validacion del Club; los datos no federativos permanecen editables.
- SQL 044 anade `actualizar_contacto_menor_representado` para actualizar solo telefono sin degradar el estado de la ficha.
- Orden TEST: aplicar SQL 044 antes de publicar frontend V94.3.3.

## Documentacion tecnica de arquitectura

La documentacion operativa y de arquitectura se mantiene en `docs/architecture/`:

- [Migraciones](docs/architecture/migrations.md)
- [Contract tests](docs/architecture/contract-tests.md)
- [Pipeline de releases](docs/architecture/release-pipeline.md)
- [Baseline reproducible](docs/architecture/baseline.md)
- [Estructura y fronteras del repositorio](docs/architecture/repository-layout.md)
- [Datasets de TEST](docs/architecture/test-datasets.md)

La raiz del repositorio debe conservar un unico `README.md`. Los README tecnicos de arquitectura no deben volver a crearse en raiz.

## V94.3.4 - cierre de la generación V94

- Conserva la pestaña activa de cada ficha de Familia durante refrescos silenciosos y recuperación de foco.
- Elimina la versión duplicada del formulario de acceso y unifica la detección de actualización en 94.3.4.
- TEST-ACCESS y TEST-S quedan saneados para identidades funcionales: tutores con identidad mínima y BASELINE con jugadores 14+ documentados y menores de 14 con/sin DNI de forma determinista.

## V95.0.0 - identidad visual y navegación 2026/27

- Abre una nueva generación visual inspirada en la equipación 2026/27: azul estructural, rojo de acción y amarillo de acento.
- La cabecera incorpora el lema configurable `De Madrid al cielo` y una firma gráfica tipo skyline.
- `configuracion_visual_club` se amplía con color secundario, lema y control de visibilidad del lema.
- Se incorpora `patrocinadores_club`: nombre, logo, URL opcional, orden y estado activo/inactivo. El frontend solo muestra patrocinadores activos y respeta su orden.
- La franja de patrocinadores es responsive y desaparece si el club no tiene patrocinadores activos.
- V95 mantiene las reglas de negocio de V94; el rediseño se implantará progresivamente sin inventar módulos no existentes.
- Convención de versión: `95.0.x` estabiliza V95; `95.1.x`, `95.2.x`, etc. añaden funcionalidad relevante dentro de la generación; `96.1.4` se reserva para el siguiente cambio estructural mayor.
- Regla de release: todo incremento de versión debe actualizar también este `README.md`.



### V95.0.1 - cabecera definitiva y navegación contextual de Familia

- Corrige la aplicación efectiva de la capa CSS V95 del primer bloque visual.
- Activa la cabecera azul 2026/27 con acentos rojo/amarillo y el lema configurable `De Madrid al cielo`.
- Familia pasa a un contexto de jugador seleccionado: selector `Mis hijos` + una única ficha activa.
- El hijo seleccionado se conserva durante la sesión y los refrescos silenciosos; las pestañas internas siguen conservando su contexto.
- En móvil el selector de hijos se transforma en una banda horizontal compacta.
- Mantiene la franja de patrocinadores basada exclusivamente en registros activos de `patrocinadores_club`.

### V95.0.2 - navegación contextual y pulido de layout

- Ensancha el selector `Mis hijos` para mostrar nombres completos con mayor claridad.
- Añade navegación contextual lateral del jugador seleccionado: Resumen, Datos, Documentos, RRMM e Inscripción.
- Mantiene sincronizada la navegación lateral con las pestañas reales de la ficha y conserva sección/hijo tras refrescos silenciosos.
- Reduce el hero de Familia en escritorio para priorizar la información operativa.
- Oculta la navegación inferior redundante de Familia en escritorio; en móvil se conserva la navegación compacta existente.
- Refuerza la presencia del lema `De Madrid al cielo` en la cabecera sin alterar su configuración dinámica.
- No modifica reglas de negocio ni requiere migraciones Supabase adicionales.


### V95.1.0 - gestión configurable de patrocinadores

- Añade al panel Club/Administrador una vista de Patrocinadores basada en `public.patrocinadores_club` creada por la migración 046.
- Permite alta, edición, orden, enlace opcional y activación/desactivación sin desplegar código.
- Permite eliminar patrocinadores con confirmación explícita.
- La franja pública se refresca inmediatamente y muestra solo registros activos respetando su orden.
- El logo se configura mediante URL; esta versión no introduce todavía almacenamiento de ficheros en Supabase Storage.
- No requiere una nueva migración: reutiliza RLS y permisos ya desplegados en V95.0.0.

### V95.1.1 - subida de logos y orden visual de patrocinadores

- Sustituye la URL manual del logo por subida directa de PNG, JPG, WEBP o SVG (máximo 2 MB).
- Añade el bucket público `patrocinadores` en Supabase Storage; solo los roles Club/Administrador pueden escribir o borrar archivos.
- Elimina el campo técnico `Orden` del formulario. Los nuevos patrocinadores se añaden al final automáticamente.
- Permite reordenar patrocinadores mediante arrastrar y soltar, con controles ↑/↓ equivalentes para móvil, teclado y accesibilidad.
- La aplicación mantiene internamente `orden` como secuencia 1..N y la recalcula después de cada movimiento o eliminación.
- Al sustituir o eliminar un patrocinador se retira también del Storage el logo administrado por la aplicación.
- Requiere aplicar la migración `047_v95_1_1_patrocinadores_storage.sql` antes de probar la subida de logos.

### V95.1.2 - footer global de patrocinadores

- Convierte la franja de patrocinadores en un footer global compartido por login y todas las areas autenticadas de la aplicacion.
- El footer solo aparece cuando existen patrocinadores activos y conserva el orden configurado por el Club.
- Sustituye el carrusel/scroll horizontal por un grid responsive con salto automatico de linea; en movil los logos se distribuyen en varias filas sin ocultar patrocinadores fuera de pantalla.
- Todos los logos usan cajas equivalentes y conservan su proporcion mediante `object-fit: contain`.
- Los enlaces configurados siguen siendo clicables y se abren de forma segura en una pestana nueva.
- La migracion `048_v95_1_2_patrocinadores_publicos_activos.sql` limita la lectura anonima a patrocinadores activos; los usuarios autenticados conservan lectura completa para administracion.
- Mantiene la regla de release: toda version actualiza tambien este `README.md`.


### V95.1.3 - limpieza de login y diagnostico oculto

- Elimina del login el aviso tecnico `Autenticacion real activa`; Supabase Auth es ya el comportamiento normal de la aplicacion.
- Oculta por defecto `Diagnostico de sesion` tanto en Login como en Perfil -> Seguridad.
- Las herramientas de soporte se activan temporalmente con 7 clics/toques consecutivos sobre la insignia de entorno/version.
- El modo soporte se conserva solo en `sessionStorage` de la pestana actual y no modifica datos del usuario ni configuracion del club.
- El footer global de patrocinadores de V95.1.2 se mantiene sin cambios.


## V95.1.4 - Hidden diagnostics activator fix

- Corrige el activador oculto de soporte: la insignia de entorno tenia `pointer-events: none` y no podia recibir clics.
- El modo soporte se activa/desactiva con 5 clics o toques consecutivos sobre la insignia de version, tambien desde el login.
- Mantiene el diagnostico oculto para usuarios normales y temporal por pestana mediante `sessionStorage`.


## V95.1.5 - Stealth support trigger

- Mantiene el activador oculto de modo soporte mediante cinco clics/toques consecutivos sobre la insignia de entorno/version.
- La insignia conserva el cursor normal y no muestra hover, animacion ni otra pista visual de interactividad.
- Los cuatro primeros clics/toques no generan feedback visible; solo el quinto activa o desactiva el modo soporte.
- No modifica autenticacion, diagnostico de sesion, patrocinadores ni reglas de negocio.


## V95.2.0 - identidad visual deportiva refinada

- Sustituye la composición azul con grandes bandas diagonales rojo/amarillo por una identidad menos ambigua y más propia del club.
- Formaliza la semántica de color: azul para estructura y navegación, rojo para acciones principales y amarillo para identidad/acento.
- Incorpora el lema `De Madrid al cielo` junto a un skyline amarillo de Madrid en la cabecera pública y autenticada.
- El login adopta una cabecera institucional azul y un fondo deportivo sobrio, manteniendo el formulario limpio y el footer global de patrocinadores.
- Las cabeceras de sección usan azul, título blanco y eyebrow amarillo; se elimina el rojo de grandes superficies de cabecera.
- Pestañas, navegación, enlaces estructurales, foco y progreso pasan a azul; botones de acción como Entrar, Guardar, Añadir o Confirmar permanecen rojos.
- Se mantienen sin cambios la gestión de patrocinadores, el footer responsive, el modo soporte oculto y las reglas de negocio.
- No requiere migración Supabase ni RESET del dataset.

## V95.2.1 - skyline organico y ajuste de viewport del login

- Sustituye el skyline geométrico incrustado en HTML por `assets/madrid-skyline-yellow.png`, un recurso PNG RGBA transparente amarillo reutilizado en login y cabecera autenticada.
- El nuevo skyline usa trazado lineal y proporción panorámica para integrarse con `De Madrid al cielo` sin el aspecto rectangular/cuadriculado de V95.2.0.
- Ajusta la composición vertical del login para que el footer global de patrocinadores participe en el viewport en lugar de quedar desplazado por un bloque de autenticación de 100vh.
- En escritorios con altura suficiente se muestran cabecera, formulario y patrocinadores sin scroll; en alturas reducidas se conserva scroll vertical normal y se compacta moderadamente el formulario.
- Mantiene sin cambios autenticación, patrocinadores, navegación, modo soporte oculto y reglas de negocio.
- No requiere migración Supabase ni RESET del dataset.

## V95.2.2 - publicación de assets en GitHub Pages

- Corrige el pipeline multi-entorno para copiar el directorio `assets/` de MAIN, TEST y DEVELOP al artefacto de GitHub Pages.
- El skyline PNG de V95.2.1 estaba correctamente versionado en Git, pero no era publicado por el workflow, que solo copiaba archivos raíz.
- Mantiene las rutas relativas `assets/...`, válidas en `/`, `/test/` y `/develop/` una vez publicado el directorio.
- Añade validaciones del asset del skyline cuando existe en la rama correspondiente.
- No requiere migración Supabase ni RESET del dataset.


## V95.2.3 - identidad Madrid integrada

- Sustituye el skyline y el lema renderizados por separado por un único PNG transparente reutilizable en cabecera pública y autenticada.
- El recurso combina la bandera rectangular oficial de la Comunidad de Madrid, `De Madrid al cielo` en amarillo y el Oso y el Madroño en blanco, siguiendo la referencia visual de la equipación 2026/2027.
- Elimina el texto HTML visible del lema para evitar duplicidad y asegurar una composición gráfica consistente.
- Mantiene el layout de login/footer validado en V95.2.1 y la publicación de `assets/` corregida en V95.2.2.
- No requiere migración Supabase ni RESET del dataset.


## V95.2.4 - pulido responsive de cabecera Madrid

- En escritorio, la marca grafica de Madrid gana aproximadamente un 35-40% de presencia y se desplaza ligeramente hacia el centro, sin aumentar la altura de la cabecera.
- En tablet se aplica una escala intermedia.
- En movil se hace deliberadamente lo contrario: la marca se reduce para no competir con el escudo, el nombre del club ni el formulario.
- En la cabecera autenticada movil se mantiene oculta la marca completa para priorizar nombre, rol y controles; permanece visible en login de forma compacta.
- La insignia de entorno/version se hace algo mas discreta sin alterar el activador oculto del modo soporte.
- No requiere migracion Supabase ni RESET del dataset.


## V95.2.5 - rediseño responsive de cabecera

- Escritorio: cabecera dividida en dos zonas equilibradas para la identidad del club y la marca Madrid.
- Móvil: cabecera en dos filas; la segunda dedica todo el ancho a bandera + “De Madrid al cielo” + Oso y Madroño.
- La cabecera autenticada adopta el mismo principio responsive en móvil.
- No modifica reglas de negocio, patrocinadores, autenticación ni modo soporte.
- No requiere migración Supabase ni RESET.


## Regression hardening after V96.3.2 functional validation
- Adds `087_equipacion_economia_delivery_boundary_contract.sql`.
- Physical preparation/delivery/displacement must not mutate Economia ledgers.
- 086 must continue delegating displacement semantics to 079.
- No schema or frontend behavior change in this hardening patch.

- Contract 087 corrected to the effective signatures: 079 private direct delivery, 083 private multiple delivery, 082 public wrapper, 086 demand delivery.


### V96.4.1 - RFFM por equipo desde Estructura
- La entidad Equipo/temporada es la identidad canónica; se elimina el catálogo paralelo hardcodeado.
- Configuración RFFM por equipo mediante backend 096: competición, grupo, tipo de juego e ID externo opcional.
- Probar conexión registra la última validación.
- Resultados, último/próximo partido y clasificación se consultan mediante Edge Function `rffm-resultados`.
- No se guardan URLs arbitrarias ni secretos RFFM.


## V96.4.6 — Modal Component Foundation

- Se formaliza `ModalUI` como capa común de ventanas sobre los `<dialog>` existentes.
- Primitives: contenedor/cabecera, tabs, secciones de formulario, grid/campos, panel de estado y acciones.
- La ficha de Equipo (Club + Federación/RFFM) es la primera migración completa.
- Regla arquitectónica: ninguna funcionalidad nueva debe crear una estética/modal ad hoc; debe componer sobre esta familia.
- `Consultar resultados` permanece deshabilitado hasta una validación RFFM correcta.


### V96.4.6 — RFFM idempotente y diagnóstico
- Guardado RFFM por UPSERT sobre equipo+proveedor; doble clic seguro y feedback integrado en StatusPanel.
- Probar conexión persiste primero los valores visibles y fuerza una consulta nueva.
- Errores de Edge Function se muestran con detalle funcional en el componente, sin alert nativo.


### V96.4.6
- Rechaza la geometría de ModalUI de V96.4.5: un dialog cerrado nunca recibe display.
- Shell viewport-safe solo en `.app-modal[open]`; cabecera/tabs visibles, body scrollable y acciones sticky.
- Cierre de ficha Equipo centralizado: X, Cancelar y Escape limpian el equipo seleccionado.
- RFFM conserva feedback busy, anti-doble clic y timeouts de 10 s (guardado) / 15 s (consulta).

### V96.4.8 — Persistencia de validación RFFM
- `Probar conexión` persiste ahora el resultado real en `ultima_validacion_at`, `ultima_validacion_ok` y `ultima_validacion_mensaje`.
- El listado de Estructura refleja inmediatamente `Verificado` o `Error`; guardar/importar configuración continúa sin equivaler a validarla.
- Se reutilizan UPDATE + RLS Club/Admin existentes en 096; no hay cambio de backend ni de esquema.


## V96.6.2 - RBAC frontend convergence phase 1
- Capability maps remain keyed by canonical `roles.codigo` values returned by Supabase.
- Supabase identities retain canonical profiles (`roleCode`) alongside temporary legacy routing aliases.
- `can()` derives authorization from the active profile's canonical role code; legacy role names are not permission keys.
- Capability selection is dynamic on every active-profile change/restore, avoiding stale or prematurely calculated effective permissions.
- Navigation remains capability-declared and fail-closed; a profile/capability mismatch emits a diagnostic warning.
- No backend migration: backend baseline remains 102.

## Correccion RFFM A/B incluida antes de despliegue
- Se corrige `supabase/functions/rffm-resultados/index.ts` para evitar que equipos del mismo club y grupo (p. ej. Benjamin A/B) se confundan cuando `external_team_id` es NULL.
- `external_team_id`, cuando existe, sigue siendo evidencia preferente y exclusiva.
- Sin ID externo, la Edge Function carga el nombre canonico del equipo Yebenes y discrimina la letra A/B/C frente al nombre devuelto por RFFM.
- La correccion se aplica a resultados/jornadas, clasificacion y goleadores, no solo a la tarjeta visual.
- La cache RFFM queda aislada tambien por `equipo_id`; equipos A/B del mismo grupo ya no comparten una misma entrada de cache cuando no tienen `external_team_id`.
- No hay migracion SQL nueva; backend de esquema permanece en 102. La Edge Function debe desplegarse junto con este candidato.

### V96.6.60 - Vistas deportivas respaldadas por RFFM
- Mis plantillas: Ficha muestra proximos partidos, ultimos resultados y racha calculada solo cuando existe identificacion fiable del equipo.
- Resultados: partidos recibidos, clasificacion y goleadores si estan disponibles; Calendario: jornadas presentes en cache RFFM.
- Estructura > Plantilla: pestanas deportivas compartidas y asignacion existente por RPC, con comprobacion de capacidades.
- No se inventan dorsales, posiciones, fotografias ni calendarios; sin cambios SQL ni de permisos.
- Candidata sujeta a validacion real de perfiles, RFFM, visualizacion y accesibilidad.

### V96.6.59 - Mis plantillas, vista deportiva con pestanas
- Navegacion por equipos autorizados y pestanas Ficha, Plantilla, Resultados, Calendario.
- Plantilla visual con avatar neutro, sin deducir posicion, dorsal o fotografia.
- Datos RFFM bajo demanda y solo si existe capacidad del perfil activo.
- Estructura > Plantilla reutiliza el estilo deportivo para filas.
- Sin modificaciones de backend o autorizacion.

### PERF-01A — FAST por defecto (candidata 18/12/2026)

La lista de Fichas usa el cargador FAST de forma predeterminada en DEVELOP, TEST y DEMO para perfiles Supabase de Club/Administrador con concesión activa y todas las capacidades requeridas (`players.read_all`, `players.manage`, `medical.read_all`, `economy.read_all`). El parámetro `?fichas_fast=1` deja de ser necesario. Los perfiles sin ese conjunto de capacidades conservan temporalmente su ruta de carga anterior; no se amplían permisos. RRMM FAST es independiente y no se modifica. Validar funcionalmente en TEST antes de promocionar a DEMO.

### V96.6.71 · PERF-RRMM R13 R5 — lector paginado y paridad autenticada (22/12/2026)

- El lector ligero de RRMM pagina las participaciones autorizadas de la temporada y los reconocimientos/citas por grupos de 80 jugadores; exige cardinalidad completa y aborta ante truncamiento. No altera SQL, Edge, permisos ni datos.
- El preview RRMM se puede habilitar explícitamente en DEVELOP y TEST con `window.YEBENES_RRMM_FAST_PREVIEW=true`. Sigue apagado por defecto y nunca puede activarse en DEMO. Solo Club con concesión y capacidades completas. Entrenador/Familia siguen sin acceso a esa ruta.
- En FULL, Playwright ejecuta `YEB-RRM-01/02` como diagnósticos autenticados sobre TEST: compara listados, estados médicos, citas, historial y un detalle, mide dos cargas por ruta y no hace escrituras. La diferencia se considera fallo diagnóstico; la ruta no se promueve a predeterminada hasta paridad y tiempos reales.
- `e2e/scripts/inventory-report.cjs` genera en el artefacto existente `INVENTARIO_FUNCIONAL.md` e `inventario-funcional-ejecucion.json`, con identificadores de pruebas, resultado, última ejecución y evidencias; no convierte pruebas estáticas en certificación E2E ni reescribe los 37 IDs de backlog.
- Las pruebas locales `rrmm-fast-paging.test.cjs` comprueban cargas superiores a 1.000 filas, paginación completa, error de truncamiento y guardas. El FULL de este commit es READ_ONLY; NO ejecuta RESET ni escrituras.


### R13 R6 / 96.6.72: RRMM Fast preparado para DEMO
- En DEVELOP/TEST se habilita solo con `window.YEBENES_RRMM_FAST_PREVIEW=true` y rol Club autorizado. En DEMO, tras promoción certificada, es la ruta de lectura por defecto para Club con `players.read_all`, `medical.read_all` y `medical.manage`; otros roles conservan su ruta previa.
- Ante un fallo de lectura FAST en DEMO, vuelta a la ruta legacy para ese contexto de sesión; `window.YEBENES_RRMM_LEGACY_ONLY=true` permite diagnóstico local. Sin cambios SQL, Edge ni RPC de escritura.
- Promoción TEST → DEMO bloqueada si el árbol no coincide con DEVELOP o no existe FULL exitoso del mismo SHA con cuatro E2E RRMM reales y gate certificado PASS. Ver `docs/quality/PERF-RRMM-R13R6.md`.

### COACH-PLAYER-01 (V96.6.75) — seguimiento deportivo

Migración `117_coach_player_followup.sql` **pendiente de aplicación real en TEST**:
notas internas inmutables con autor/fecha del servidor; posiciones habilitadas,
predominante obligatoria y períodos de vigencia por jugador y temporada.
La autorización de lectura/escritura se decide en PostgreSQL, no por el
perfil seleccionado en el navegador; Estructura puede consultar, mientras
solo el entrenador asignado al equipo puede registrar notas/posiciones.
Las vistas Mis plantillas y Estructura agrupan por predominante, con categoría
«Sin posición asignada». No se deducen minutos jugados de estos intervalos.

Pruebas: `node --test e2e/coach-player-contract.test.cjs` (estático + VM),
`YEB-CP-01/02` (Playwright TEST lectura y rechazo) y `YEB-CP-03/04`
(escrituras reales TEST-S solo con `YEB_COACH_PLAYER_PERSISTENT=YES_TEST_S_RESET_APPROVED`,
tras RESET autorizado y con RESET posterior obligatorio). Nunca ejecutarlas
contra DEMO. **No considerar certificada esta funcionalidad hasta tener
migración aplicada, evidencias JWT reales y verificación post-reset.**

### V96.6.76 - COACH-PLAYER pitch selector (frontend only)
- Visual pitch replaces grouped checkboxes; existing codes, selection, predominant and RPC stay unchanged.
- Hover/focus tooltip exposes full position name; accessible checkbox names remain.
- Requires UX regression and authenticated CP-05/position save checks before certification.
