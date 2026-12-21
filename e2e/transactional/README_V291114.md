# V291.114 — Extensión negativa CAS (SQL, TEST)

Alcance: añade a V291.113 un escenario de revisión CAS obsoleta en la misma transacción PostgreSQL, aislado mediante SAVEPOINT y ROLLBACK TO SAVEPOINT. Comprueba que no aumenta la revisión ni cambia la asignación vigente tras el intento rechazado. Siempre termina con ROLLBACK y verifica ausencia de residuo de idempotencia. La ejecución está deshabilitada por defecto (`v114_sql_rollback=false`).

No certifica JWT HTTP, permisos de un usuario real, efectos económicos ni restauración ante interrupción del proceso. No se modifica backend ni DEMO. No ejecutar simultáneamente V113 y V114 sobre la misma fixture; seleccionar solo V114 cuando se habilite. Las pruebas locales son de contrato, no sustituyen la ejecución remota.

Pruebas: `node --check e2e/transactional/v114-rpc115-extended.cjs` y `node --test e2e/transactional/v114-rpc115-extended.test.cjs`.
