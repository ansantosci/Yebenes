# Yébenes · Activar auditoría TEST (V0.6)

## Paso único de aprovisionamiento (manual, una vez)

1. Abre Supabase **TEST** (comprueba el project ref `eenzhtnwnimpqurjpaok`). En SQL Editor ejecuta `crear_rol_auditoria_TEST.sql`, reemplazando el marcador por una contraseña aleatoria fuerte y exclusiva. **No** uses una contraseña que contenga comillas simples; si las contiene, escápalas correctamente. No compartas la consulta con contraseña ni guardes el SQL rellenado en el repositorio.
2. En Supabase TEST > Connect, obtén el host y puerto del **Session pooler** (preferido en GitHub Actions). Usa usuario `yebenes_audit_reader.eenzhtnwnimpqurjpaok`, contraseña recién creada, base `postgres` y TLS. No reutilices `SUPABASE_TEST_DB_URL`: puede ser administrativa. No inventes el host del pooler: cópialo del panel TEST.
3. En GitHub > Settings > Secrets and variables > Actions > New repository secret crea `YEB_TEST_READONLY_DATABASE_URL` con la URL PostgreSQL del rol dedicado. Codifica caracteres especiales de la contraseña en URL (`@`, `#`, `%`, `/`, `:`). **No compartas su valor**.
4. Haz commit del workflow y carpeta e2e; en Actions revisa la ejecución `Yebenes | Regresion automatica TEST`. Descarga el artefacto con `regression-report/index.html` y `reporte.json`.

## Qué certifica / qué no

`DB-RPC` certifica catálogo y ACL; `DB-JOBS` certifica programación; `DB-DAILY` y `DB-MINUTE` muestran ejecuciones, no efectos de negocio. La correlación HTTP y la comprobación de efectos de las dos RPC siguen **NO IMPLEMENTADO**. Las pruebas mutantes CAS, mayoría de edad y notificaciones permanecen pendientes de fixtures aisladas. SonarCloud es opcional: `SONAR_TOKEN` de lectura si la API lo requiere.

## Seguridad

La auditoría se ejecuta en `BEGIN READ ONLY`, verifica identidad y modo de solo lectura y no recibe secretos de DEMO ni service_role. El rol no tiene privilegios de escritura asignados. El workflow puede fallar en Playwright por pruebas existentes: no implica automáticamente un defecto de producción.

## Verificación y revocación

Para retirar acceso en TEST: `REVOKE SELECT ON cron.job, cron.job_run_details FROM yebenes_audit_reader; REVOKE USAGE ON SCHEMA cron FROM yebenes_audit_reader; ALTER ROLE yebenes_audit_reader NOLOGIN;` y elimina el secreto de GitHub. No ejecutes estas sentencias en DEMO.
