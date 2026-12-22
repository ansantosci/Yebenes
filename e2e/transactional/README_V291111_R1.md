# V291.111 R1 — TLS discovery

Corrige exclusivamente la conexión PostgreSQL del descubrimiento TEST-S. Reutiliza el certificado CA Supabase y las raíces Node que ya utiliza live-readiness.cjs; conserva verificación TLS y el guard de destino. No cambia SQL, backend ni workflow.

Validación: `node --test e2e/transactional/v111-discovery.test.cjs` y `node --check e2e/transactional/v111-discovery.cjs`.

Ejecución remota pendiente en GitHub Actions sobre develop.
