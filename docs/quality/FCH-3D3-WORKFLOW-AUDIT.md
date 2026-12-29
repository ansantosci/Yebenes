# Yébenes — Auditoría de compatibilidad CI / despliegues — FCH-3D.3

Fecha: 2026-12-28. Fuente: ZIP `Yebenes_develop(20261228-114708).zip`, baseline `fb5676d`, junto al paquete incremental FCH-3D3-CI y su corrección REPLAY, ambos reflejados en la copia local auditada. Esta revisión es **estática y offline**. No representa inspección del último SHA remoto ni una ejecución de GitHub Actions/Supabase.

## Inventario comprobado

- **21 definiciones YAML** de `.github/workflows/` cargan sin error de sintaxis YAML.
- `00 - DEVELOP release (FAST or FULL)` se dispara por push a `develop`. FAST es el comportamiento normal salvo cambio de `e2e/certification-request.json` que autorice FULL; `validate_version` es gate obligatorio y la calidad es informativa.
- `01 - Promote Yebenes release` / CI-ORCH mantiene `DEVELOP_TO_TEST`, `TEST_TO_DEMO` y los modos `FRONTEND_ONLY_*`. Los modos frontend-only **rechazan** cambios a workflows, SQL y scripts de certificación; esta ampliación requiere la promoción **completa** y no debe disfrazarse de frontend-only.
- `Yebenes | Regresion automatica TEST (solo lectura)` mantiene `workflow_call`, `workflow_dispatch` y `schedule 06:20 UTC`; el `TEST_TO_DEMO` normal usa su resultado read-only.
- `03 - Certify TEST-S transactions (isolated)` sigue siendo manual, exige confirmación y usa RESET inicial/final; la nueva suite `fch3d3` queda allí para HTTP/Storage con escrituras autorizadas.
- El gestor de dataset `supabase-test-dataset-manage.yml` es **compartido por 4 workflows**: DEVELOP FULL persistent, certificación FULL legacy, gestión de datos sintéticos, y certificación aislada 03. Su semántica debe seguir siendo general.

## Hallazgos sobre el primer paquete

| Hallazgo | Evidencia | Riesgo | Corrección incluida |
|---|---|---|---|
| FCH-3D3 se añadía a **todos** los RESET `COMPLETO` del gestor compartido | `supabase-test-dataset-manage.yml`: carga incondicional de `25-fch3d3-federative.sql` en escenario `COMPLETO` | Un test experimental influía en recargas de otros circuitos, posible deriva de datos y fallo de regresiones preexistentes | **Eliminar la carga automática**. Sembrar únicamente en `03` después del RESET inicial y antes de las pruebas JWT |
| Las pruebas nuevas de contrato no entraban en FAST ni en la regresión general | `develop-frontend-preview.yml`, `yebenes-regresion-automatica.yml` | No eran regresiones permanentes; solo corrían al lanzar `03` | Ejecutar **comprobaciones no persistentes** en el gate DEVELOP, la regresión TEST programada/reutilizada y el gate frontend de promoción |
| El RESET final esperaba reconstruir seis requisitos FCH específicos | `fch3d3-no-residue.sql` | La suite alteraba permanentemente el escenario `COMPLETO` habitual | Verificar **cero** requisitos/históricos/documentos/archivos FCH tras el RESET general |
| El diff afecta CI, SQL y scripts | `validate-frontend-only-delta.sh` | `FRONTEND_ONLY_*` falla por diseño | Usar `DEVELOP_TO_TEST`, sin relajar guardarraíles ni introducir nuevos modos |

## Alcance exacto de la corrección

1. Se mantiene la limpieza segura de Storage **antes del RESET SQL**, acotada al bucket privado `documentacion-federativa`, a inscripciones registradas en TEST-S y al subdirectorio `fch3d3/`. Es un paso no-op si no hay objetos; si no puede verificarse su seguridad, bloquea el RESET en lugar de borrar rutas ambiguas.
2. El RESET general `COMPLETO` vuelve a cargar sus escenarios normales, **sin** requisitos FCH-3D3 adicionales. Solo el job aislado 03 siembra temporalmente los seis casos para su propia prueba.
3. El RESET final de la suite FCH vuelve a la situación compartida y la verificación comprueba ausencia total de residuos FCH.
4. Los contratos estructurales FCH se ejecutan sin escrituras en las rutas automáticas normales. No se crea un nuevo workflow ni un modo nuevo de despliegue. El test JWT con escrituras **no se programa diariamente**: eso requeriría mutar y resetear TEST-S en cada auditoría y rompería el contrato de regresión solo lectura.
5. Se conservan las ramas, los modes, los scripts de promoción, la certificación de TEST/DEMO y el aislamiento de entornos. No se altera ninguna RPC de negocio.

## Evidencia local y límites

- `70/70` pruebas de Node de certificación y release PASS (ficheros `scripts/certification/*.test.cjs`, `scripts/release/*.test.cjs`, `e2e/ci-fast-full-contract.test.cjs`, `e2e/release-mode.test.cjs`).
- Sintaxis JS de runners comprobada; **21/21** workflows parseados como YAML.
- `render-demo-dataset.mjs --kind reset` ejecutado offline sobre `01-reset-test-s.sql`: render DEMO-S compatible con sus guardas de sustitución (sin tokens TEST-S residuales).
- El ciclo real **RESET → JWT/Storage → RESET → no-residue** no está certificado: requiere ejecución remota en GitHub Actions contra Supabase TEST-S. La copia del repositorio disponible es `fb5676d` + paquete FCH original/corrección, no el nuevo SHA remoto después del push del usuario.
- La capa Storage no es transaccional con PostgreSQL. Un fallo de infraestructura entre el borrado físico y el RESET SQL puede requerir reparación/reintento. Los controles locales no sustituyen ese ciclo de integración.

## Recomendación operativa

Aplicar la corrección a `develop` solo tras `git apply --check` contra el commit publicado. Ejecutar Node y validación de diff; después confirmar su push. Observar los gates automáticos de DEVELOP. Para esta tanda de cambios **usar la promoción completa `DEVELOP_TO_TEST`**, no FRONTEND_ONLY. La suite 03 solo se usa para la certificación persistente cuando se autorice; no es una etapa nueva que el usuario deba seleccionar para cada despliegue.
