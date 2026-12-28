# FCH-3D.3 — extensión del circuito existente TEST-S (28/12/2026)

**Baseline**: `fb5676dd3cef3deeb1f7d0fdd80271dda81ce818` (`develop`, frontend 96.6.81). Esta entrega no toca frontend ni RPC de negocio. No altera DEMO.

## Qué se ha integrado

Se amplía el workflow **03 - Certify TEST-S transactions (isolated)** con una suite `fch3d3`. Se conservan el procedimiento manual de autorización, el mismo dataset manager `RESET -> COMPLETO`, el bloqueo de concurrencia, los gates y el veredicto; no se crea otro workflow ni otro sistema de autenticación.

La variante nueva utiliza las cuentas permanentes TEST-ACCESS (Club, entrenador, tutores de familias 1/2, jugador adulto y multiperfil) y añade seis requisitos a **dos inscripciones que ya son propiedad de TEST-S**. Cinco requisitos tienen ID determinista y un sexto reutiliza `identidad_rffm`, creado por el trigger de inscripción (evita violar `UNIQUE (inscripcion_id,codigo)`). Todos los requisitos quedan registrados en `private.test_dataset_entities`. Se insertan solo si `scenario=COMPLETO`.

El runner usa JWT reales de usuarios de prueba para carga/lectura en Storage, aislamiento de perfiles, registro y revisión, control de documento validado, requisitos sin archivo y subtipos inválidos. Concurrencia, replay e inexistencia real del objeto son **diagnósticos**: no se etiquetan como integridad certificada mientras las RPC actuales no ofrezcan CAS, idempotencia y comprobación de objeto. La falta de autorización o la rotura de integridad básica bloquean el gate.

## Recuperación y RESET

1. `reset_before`: antes de la demolición SQL, `fch3d3-storage-clean.cjs` identifica en `storage.objects` **solo** objetos de `documentacion-federativa` pertenecientes a inscripciones inscritas en TEST-S y con prefijo `UUID/fch3d3/`. Valida nombre y hace un DELETE de archivos mediante **Storage API** con la credencial backend de TEST. No usa SQL DELETE contra `storage.objects`, pues eso puede dejar archivos huérfanos.
2. `01-reset-test-s.sql`: limpia historial y documentos federativos generados con IDs aleatorios **transitivamente por inscripción TEST-S**, antes de borrar requisitos. Conserva todas las inscripciones no registradas como TEST-S.
3. Se recrea el dataset sintético `COMPLETO` y se añade `25-fch3d3-federative.sql`.
4. `certify` ejecuta pruebas con JWT reales, exclusivamente contra TEST. Su salida JSON sanitizada queda en `e2e/transactional-report/FCH3D3_JWT_TEST_S.json`.
5. `reset_after` se ejecuta aunque fallen las pruebas, siempre que `reset_before` haya terminado correctamente. Se repite el cleanup Storage + RESET SQL + recreación de datos.
6. `verify` exige la **restauración de los seis requisitos en estado original**, ningún documento/historial creado por esas pruebas y cero objetos físicos `fch3d3/` en el bucket. `verdict` solo es verde si pruebas, ambos resets y verificación final pasan.

## Antes de ejecutar en GitHub Actions

Ejecutar pruebas locales de contrato: `node --test scripts/certification/test-s-gate.test.cjs scripts/certification/workflow-contract.test.cjs scripts/certification/fch3d3-contracts.test.cjs`; validar sintaxis Node y `git diff --check`. Después, tras confirmar commit/push del usuario, ejecutar **03 - Certify TEST-S transactions (isolated)**, rama `develop`, suite `fch3d3`, confirmación `CERTIFY_FCH3D3_TEST_S`.

**Evidencia actual:** pruebas de contrato y simulación de API Storage ejecutadas offline. Sin credenciales ni conexión a Supabase TEST en la preparación: **no se ha certificado aún el RESET remoto ni los resultados JWT**. Si `reset_before` falla a mitad de la recarga, se bloquea la certificación y requiere reparación supervisada; no existe transacción atómica entre PostgreSQL y el Storage físico.

**Alcance pendiente:** contrastar informe real CI, decidir cambios acotados de backend solo ante brecha demostrada, y registrar cierre/evidencia en el maestro de continuidad. No reabrir FCH-1/2/3A/3B/3C ni COACH-PLAYER sin fallo probado.
