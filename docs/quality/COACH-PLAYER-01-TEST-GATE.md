# COACH-PLAYER-01 — Notas, posiciones e historial | V96.6.73

**Estado:** código implementado localmente; backend nuevo no aplicado y ninguna prueba real JWT de escritura ejecutada en este corte. **NO CERTIFICADO.**

## Alcance funcional

- Cada nota es inmutable y lleva texto, fecha/hora del servidor, autor real, jugador, temporada y equipo. Máximo 1.200 caracteres. Visible únicamente a responsables del equipo o a personal autorizado de Estructura; no a familias/jugadores.
- Selección múltiple de 18 posiciones (incluidas variantes derecha/izquierda), una predominante obligatoria. Se registra cada cambio real como período desde/hasta, por jugador/temporada; se conserva el historial sin retrodatación. Una repetición idéntica no genera período adicional.
- Mis plantillas y Estructura agrupan por la predominante actual, con grupo de jugadores sin asignación.
- Intervalos de predominante son períodos declarados por entrenador, **no** minutos disputados en partidos.
- Las notas de un equipo no son accesibles desde otro; el historial de posiciones del mismo jugador/temporada sigue al jugador cuando cambia de equipo.

## Arquitectura y permisos

- Migración incremental `supabase/migrations/117_coach_player_followup.sql` (tablas, índices, RLS sin grants directos, RPC `seguimiento_plantilla_v1`, `seguimiento_jugador_v1`, `anadir_nota_seguimiento_v1`, `guardar_posiciones_seguimiento_v1`).
- Identidad real `auth.uid()`/`private.current_person_id()`, capacidades de entrenador y asignación vigente; no se acepta autor ni fecha del cliente. El club puede consultar con capacidades `structure.manage` + `players.read_all`, pero no escribir con RPC. Solo temporada activa para escribir.
- Cierre y apertura de período en una transacción con bloqueo de jugador (`FOR UPDATE`), índice de vigencia única e idempotencia para valores sin cambios.
- Frontend no usa localStorage para datos técnicos ni crea datos ficticios. Al cambiar de identidad se cierra y vacía el diálogo.

## Puertas de aceptación y orden recomendado

1. Revisar el estado remoto real de `develop` y evitar sobrescribir cambios no incluidos en la base `ef7c9b4` + corrección `7da1fd5`.
2. Ejecutar Node, arquitectura, versionado y contrato DB **sin desplegar**.
3. Aplicar migración 117 primero a Supabase TEST mediante el flujo de cambios SQL normal. Verificar firmas, RLS y grants; no trasladar a DEMO todavía.
4. Ejecutar pruebas `YEB-CP-01/02` en navegador TEST con entrenador real. Resultado diagnósticos; deben mostrar jugadores reales de TEST-S.
5. Preflight: seleccionar el UUID exacto desde el registro administrativo TEST-S y comprobar que el entrenador de pruebas lo tiene asignado; **no** seleccionar al primer jugador de una plantilla real. Tras autorización explícita, ejecutar `YEB-CP-03/04` contra TEST con opt-in `YEB_COACH_PLAYER_PERSISTENT=YES_TEST_S_RESET_APPROVED` más `E2E_ENABLE_WRITES=YES_TEST_ONLY`, `E2E_WRITE_CONFIRM=SOLO_TEST_SINTETICO`, `E2E_TEST_PASSWORD` y `YEB_CP_TEST_S_PLAYER_ID` (UUID registrado en `private.test_dataset_entities` con `dataset_id=TEST-S` y `table_name=jugadores`), comprobar historial, prohibiciones, autor y fecha. Ejecutar después RESET `02 - Manage synthetic data` y auditar postflight; no activar en un FULL READ_ONLY común.
6. El RESET TEST-S limpia también notas y posiciones cuyos jugadores, equipos, temporadas o entrenadores estén registrados como sintéticos. Probar este cierre en TEST antes de DEMO; nunca borrar información fuera del registro TEST-S.
7. Solo con todos los gates y evidencia post-reset, alinear TEST/DEMO y verificar visualmente ambas vistas. Evitar cualquier escritura en DEMO de prueba.

## Regresión y límites

- `node --test e2e/coach-player-contract.test.cjs` prueba ACL SQL, catálogo y agrupación VM; no acredita el backend desplegado.
- `e2e/tests/21-yeb-coach-player.spec.js` incorpora cuatro casos, de los que dos son diagnósticos de solo lectura y dos requieren autorización de escritura TEST-S.
- `COACH-PLAYER-STATIC` se añade al orquestador de regresión; `e2e/functional-inventory.json` e inventario de backlog contienen el identificador estable.
- No se alteran RRMM FAST, RPC 115, economía ni servicios de notificaciones. BIGBANG-FICHAS sigue siendo el siguiente hito una vez certificada esta funcionalidad.

## R13 R7 · Corrección de CP-02 tras FULL #181 (24/12/2026)

- Evidencia: FULL #181 (`371c087`) terminó con gate certificado PASS; `YEB-CP-01` PASS, `YEB-CP-02` FAIL (`NO_ASSIGNED_TEAM`), `YEB-CP-03/04` SKIPPED por falta de aprobación persistente. El fallo 02 ocurrió **antes de consultar el backend**, durante la carga asíncrona de equipos. No constituye evidencia de fallo de ACL.
- Ahora CP-02 espera a que el entrenador tenga visible un jugador en su equipo antes de obtener el identificador de equipo; verifica respuesta real de la RPC `seguimiento_plantilla_v1` para ese equipo y solo después prueba denegaciones `42501` con un UUID inexistente. La ausencia de plantilla es un fallo diagnóstico explícito, no un PASS falso.
- **Alcance del negativo:** el UUID inexistente demuestra rechazo de un recurso no autorizado. No sustituye una prueba específica con un jugador real asignado a **otro** entrenador; esa prueba requiere un escenario TEST-S con dos equipos/entrenadores inventariados.
- La nueva petición FULL es READ_ONLY. No activa `CP-03/04` ni `RESET`, ni implanta migraciones. Tampoco modifica la versión de frontend 96.6.73 ni la base de datos.

### Para cerrar escritura y despliegue (todavía pendiente)

1. Acreditar por evidencia de despliegue que la migración `117_coach_player_followup.sql` se aplicó **en Supabase TEST**. Ejecutar el contrato SQL `supabase/tests/contracts/117_coach_player_followup_contract.sql` en TEST bajo las credenciales de despliegue de solo verificación. Si no está aplicada, ejecutar primero `DEVELOP_BACKEND_PREVIEW` para TEST.
2. Identificar con consulta administrativa en TEST un `jugadores.id` incluido en `private.test_dataset_entities` con `dataset_id='TEST-S'` y `table_name='jugadores'`, con inscripción actual y asignación activa al **entrenador TEST-ACCESS** de `coach.test@yebenes.test` durante la temporada activa. Sin esa correspondencia, no usar el UUID en las pruebas; el permiso no se obtiene por el mero registro sintético.
3. Antes de escrituras: autorización expresa, snapshot de notas y posiciones existentes, comprobar la capacidad de recuperación/RESET de TEST-S, habilitar únicamente el recorrido `YEB-CP-03/04` con las variables documentadas y registrar evidencia persistente del resultado. Ejecutar RESET autorizado y comprobar que no quedan residuos TEST-S; registrar fallos de recuperación como bloqueantes. No aplicar nunca a DEMO.
4. Después, solicitar FULL exacto del commit que se pretenda promocionar y revisar tanto los cuatro casos CP como los cuatro RRMM. El FULL de solo lectura y los contratos Node **no** constituyen certificación transaccional.
