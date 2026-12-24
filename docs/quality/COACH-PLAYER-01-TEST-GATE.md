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
