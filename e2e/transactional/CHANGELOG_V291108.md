# V291.108 - Inventario remoto verificable de solo lectura

Base: develop 0b9da2e + V291.107 ya integrado en el repositorio remoto segun el informe readiness-1.

- Se conserva el preflight V291.107 (4 PASS / 5 BLOCKED); no se alteran los criterios de certificacion.
- Nuevo live-readiness.cjs: inspeccion del catalogo PostgreSQL TEST, cron diario y ultimas 8 ejecuciones de ese job, bajo transaccion READ ONLY y rol de auditoria.
- El workflow manual genera `live-readiness.json` y `LIVE_READINESS.md` dentro del artefacto `yebenes-v291108-readiness-N`.
- No se ejecutan RPC, no se crean fixtures, no se alteran datos, RLS, migraciones, Edge Functions, frontend ni DEMO.
- Pruebas locales: 4/4 PASS. Certificacion funcional RPC115 y mantenimiento: PENDIENTE.
