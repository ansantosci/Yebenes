# CI-ORCH v2.8 — promoción sostenible de Yébenes

**Estado:** propuesta implementada en código, con pruebas locales. **No desplegada ni certificada en GitHub Actions** hasta que se promueva el commit del workflow. Base: aplicación 96.6.75, 25/12/2026.

## Principio

**La misma versión y sus pruebas viajan juntas.** La promoción verifica el contenido que va a entregar, no un identificador histórico R13 R6 ni la retención de artefactos de otra ejecución. Sonar/QUAL es informativo. Una prueba certificada o una prueba funcional requerida que falle impide publicar.

## Uso cotidiano

| Cambio | En DEVELOP | Promoción habitual | Control antes de DEMO |
|---|---|---|---|
| Solo frontend, CSS o UX + pruebas asociadas | Commit del frontend, prueba Playwright modificada y contratos necesarios; FAST automático | `01 - Promote Yebenes release` → `FRONTEND_ONLY_ALL`; confirmación `FRONTEND_ALL` | Rechazo de migraciones/workflows/backend; arquitectura; pruebas **reales** de los `.spec.js` modificados contra Supabase TEST, read-only, en desktop; ninguna omitida; TEST/develop con árbol idéntico |
| Backend, migraciones, Edge, scripts de infraestructura o CI | Commit con pruebas; FAST; backend preview en TEST si corresponde | `DEVELOP_TO_TEST` (`PROMOTE_TO_TEST`) y después `TEST_TO_DEMO` (`PROMOTE_TO_DEMO`) | Regresión completa de solo lectura ejecutada en la misma promoción, más E2E modificados si cambió el frontend; contratos, migraciones idempotentes, arquitectura; nada de artefactos caducados |
| Diagnóstico sin modificar entornos | Sin cambios | `DRY_RUN` | Diferencias, clasificación y seguridad entre ramas |

**No es necesario lanzar manualmente 00 FULL ni modificar `certification-request.json` para un cambio frontend aislado.** FAST se dispara por el push. La certificación TEST-S con escrituras sigue independiente, requiere opt-in explícito y no se ejecuta en promociones de frontend.

## Archivos permitidos en frontend + pruebas

Cliente: `index.html`, `app.js`, `styles.css`, `config.js`, `sw.js`, `version.json`, `manifest.webmanifest`, `README.md` y `assets/**`.

Evidencia funcional asociada: `e2e/tests/*.spec.js`, `e2e/*.test.cjs`, `e2e/functional-inventory.json`, `docs/quality/*.md`.

**Prohibidos en frontend-only:** `supabase/**`, `.github/**`, `scripts/**`, `e2e/config/**` y `e2e/automation/**`. La mezcla de frontend y cambios de infraestructura siempre va por el circuito completo. Un frontend modificado sin una prueba Playwright modificada queda bloqueado: no se infiere cobertura.

## Cómo se certifica el frontend antes de DEMO

1. El orquestador sincroniza DEVELOP → TEST; antes del paso a DEMO exige igualdad exacta del **árbol Git** TEST y DEVELOP, no igualdad de SHA (los merges producen SHA nuevos).
2. Identifica los `.spec.js` modificados en el delta efectivo; ejecuta sus casos de escritorio contra el frontend local de TEST y la base TEST, con escritura persistente deshabilitada.
3. Se excluyen únicamente los casos etiquetados `@write` o `@transactional`; estos solo se certifican con el workflow transaccional autorizado. Los demás deben estar **ejecutados realmente** y en PASS; los skipped y fallos bloquean.
4. Ejecuta las pruebas unitarias modificadas, los contratos estáticos de release, comprobaciones de arquitectura y PERF-01A.
5. Antes de promocionar, verifica otra vez que el árbol TEST sigue siendo exactamente el que pasó pruebas. Si alguien ha cambiado la rama se detiene de forma trazable.
6. Git se promociona y se publica Pages mediante la infraestructura habitual; para frontend-only se omiten migraciones, Edge Functions y escrituras en DEMO.

**Nota de alcance:** la comprobación de frontend valida los casos modificados, no toda la aplicación. La regresión amplia permanece disponible por `TEST_TO_DEMO` y por ejecuciones periódicas. No confundir casos diagnósticos existentes con E2E certificados en esta entrega.

## Por qué han fallado #441 y #444

- **#441:** la lista permitida solo admitía archivos visuales; rechazó los tests `e2e/coach-player-ux.test.cjs`, `e2e/tests/21-yeb-coach-player.spec.js` y el inventario aunque pertenecían a la misma entrega UX. Ahora se aceptan como evidencia y se ejecutan antes de DEMO; no se permite saltarse sus comprobaciones.
- **#444:** el gate tenía codificado **«R13 R6 FULL RRMM»**, exigía artefacto FULL retenido para SHA exacto y no reconocía merges de la misma versión. Ahora los gates son genéricos, con pruebas del contenido candidato en la misma ejecución. No dependen de la caducidad de un ZIP histórico ni de reemitir `request_id` para cada promoción.

## Diagnóstico de fallos: dónde mirar

| Señal | Significado y remedio |
|---|---|
| `FRONTEND_SCOPE` (20) | Hay migración, workflow, script o backend en la entrega. Elegir circuito completo, sin editar la lista de permitidos ad hoc. |
| `FRONTEND_COVERAGE` (23) | Falta una prueba Playwright asociada a un frontend modificado, o no se ha podido descubrirla. Incorporar cobertura real. |
| `TEST_CREDENTIAL_MISSING` / `FRONTEND_TEST_GATE` (24) | No se pudo autenticar en TEST, los casos se omitieron o fallaron. Revisar la evidencia de Chromium TEST, sin publicar en DEMO. |
| `RELEASE_TREE_MISMATCH` (40) | TEST y DEVELOP no tienen el mismo contenido. Sincronizar DEVELOP → TEST. |
| `RELEASE_TREE_CHANGED` / `RELEASE_SOURCE_MOVED` (45) | TEST o DEVELOP cambió después del análisis/certificación. Volver a validar el candidato. |
| `RELEASE_DESTINATION_MOVED` (46) | MAIN cambió después del análisis. Reiniciar para evitar promover sobre contenido nuevo no revisado. |
| Fallo `full_release_tests` | Falló la regresión certificada de solo lectura contra TEST. Consultar el informe de esta misma ejecución. |
| Fallo en migración/Edge/Pages | El código supera pruebas, pero falló una etapa de despliegue. Investigar contrato o infraestructura concretos. |

## Despliegue inicial de la propia simplificación

La primera aplicación cambia `.github/workflows` y `scripts/release`: **NO** se promociona con `FRONTEND_ONLY_ALL`. Publicar el ZIP en DEVELOP, ejecutar sus tests, usar `DEVELOP_TO_TEST`, verificar y después `TEST_TO_DEMO` con el gate read-only nuevo. Una vez alineado el contenido de las tres ramas, las siguientes entregas frontend con E2E podrán usar `FRONTEND_ONLY_ALL` en un solo lanzamiento.

## Garantías preservadas y límites

- Jamás probar con escrituras reales en DEMO; TEST-S transaccional permanece opt-in, con RESET y postverificación.
- No se desactiva architecture-guardrails, ni control de versión, ni permisos Git, ni protección contra divergencias de ramas, ni controles de DB/Edge para promociones completas.
- QUAL-03A/SonarCloud siguen informativos según la política de congelación; no son excusa para suprimir tests funcionales.
- El primer rollout de CI-ORCH v2.8 debe confirmarse con el resultado real de GitHub Actions; los  tests locales no certifican el comportamiento remoto del runner.
