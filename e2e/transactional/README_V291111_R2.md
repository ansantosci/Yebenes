# V291.111 R2 - TEST administrative catalog discovery

Manual workflow only. Uses SUPABASE_TEST_DB_URL and SUPABASE_TEST_PROJECT_REF, strictly checks the fixed TEST ref, and begins an explicit READ ONLY PostgreSQL transaction. Catalog uses pg_catalog to avoid information_schema privilege filtering; TEST-S registry reports aggregate counts only. No DML, RPC calls, fixture writes, or DEMO access. TLS certificate validation stays enabled. Output: e2e/transactional-report/V111_ADMIN_DISCOVERY.json. All functional certification remains BLOCKED until authenticated tests and verified isolation/restore exist.

The existing read-only auditor remains unchanged. The admin credential is scoped to this manual step; no credential values are logged. If the registry is missing or inaccessible, the job fails closed or reports BLOCKED, never PASS.
