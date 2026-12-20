-- EJECUTAR SOLO EN SUPABASE TEST (SQL Editor). Revisar project ref antes.
-- Sustituir __CLAVE_ALEATORIA_LARGA__ por una clave exclusiva de 32+ caracteres.
-- La clave no debe guardarse en Git ni compartirse por chat.
-- IMPORTANTE: este script no ejecuta RPC ni cron.
DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='yebenes_audit_reader') THEN
   CREATE ROLE yebenes_audit_reader LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD '__CLAVE_ALEATORIA_LARGA__';
 ELSE
   RAISE EXCEPTION 'El rol ya existe. Revisar manualmente antes de alterar credenciales';
 END IF;
END $$;
ALTER ROLE yebenes_audit_reader SET default_transaction_read_only = on;
ALTER ROLE yebenes_audit_reader SET statement_timeout = '12s';
GRANT CONNECT ON DATABASE postgres TO yebenes_audit_reader;
GRANT USAGE ON SCHEMA cron TO yebenes_audit_reader;
GRANT SELECT ON TABLE cron.job, cron.job_run_details TO yebenes_audit_reader;
-- No conceder acceso a tablas de negocio ni permisos EXECUTE sobre RPC.
-- pg_catalog es consultable por defecto para metadatos de funciones.
SELECT rolname,rolsuper,rolcreatedb,rolcreaterole,rolcanlogin
FROM pg_roles WHERE rolname='yebenes_audit_reader';
