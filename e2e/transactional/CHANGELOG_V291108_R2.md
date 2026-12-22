# V291.108 R2 — Diagnóstico de catálogo y Cron en TEST

- No modifica backend, datos ni configuración.
- Enumera las firmas y esquemas visibles de RPC relacionadas con mayoría de edad; mantiene BLOCKED si el nombre esperado no aparece, sin afirmar que la función no exista.
- Comprueba visibilidad del catálogo Cron y enumera candidatos de nombre cuando no encuentra el job exacto; distingue ausencia visible de ejecución fallida.
- Conserva transacción READ ONLY, usuario auditor, TLS y el resto de controles.
- Los efectos funcionales y transaccionales continúan sin certificar.

## Validación
`node --check e2e/transactional/live-readiness.cjs`
`node --test e2e/transactional/live-readiness.test.cjs`

La prueba remota queda pendiente del workflow manual en develop.
