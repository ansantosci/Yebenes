# Supabase migrations workflow

Managed migrations start at `044_*.sql`. Files 001-043 are historical baseline and are never executed or registered by this workflow.

Workflow: `.github/workflows/supabase-migrations-deploy.yml`

## TEST
Run manually with `source_ref=develop` (or `test`) and `target=TEST`. The workflow uses `SUPABASE_TEST_DB_URL`.

## DEMO
Run manually only after the migration has reached `main`, with `source_ref=main`, `target=DEMO`, and `demo_confirmation=DEPLOY_DEMO`. The workflow uses `SUPABASE_DEMO_DB_URL`.

For every managed migration the workflow calculates SHA-256. If a migration is already registered with the same hash it is skipped. If the same filename has a different hash, deployment aborts.

Registry: `private.schema_migrations`. It is bootstrapped automatically. Application roles receive no access to the registry.

## 116 | SEC-NOTIF-TEST: extensiones (candidata, sin despliegue)

`116_sec_notif_test_cron_net_extensions.sql` habilita `pg_cron` en `pg_catalog` y `pg_net` en `extensions`, de forma idempotente. El contrato de solo lectura `116_sec_notif_test_cron_net_extensions_contract.sql` valida la instalacion y los esquemas en TEST o DEMO. **No** crea trabajos Cron, solicitudes HTTP, secretos Vault, ni altera las Edge Functions.

Primero integrar en `develop`, comprobar que no haya otras migraciones pendientes y ejecutar el workflow existente `INTERNAL - Supabase migrations and contracts` con `source_ref=develop` y `target=TEST` (sin confirmacion DEMO). Este circuito no despliega Edge Functions. Validar resultado, registro y extensiones antes del aprovisionamiento separado de Vault y jobs. No promocionar a DEMO por esta fase.
