# V291.110 — Oraculos ejecutables, sin escrituras

El nuevo oraculo comprueba respuestas y snapshots para: cambio de equipo, revision CAS, auditoria, idempotencia, economia, repeticion sin efectos y rechazos ACL/CAS. Los tests usan exclusivamente objetos sinteticos en memoria; NO son una certificacion remota.

La certificacion transaccional real continua BLOQUEADA hasta disponer de fixture exclusiva aprobada, identidades JWT reales de TEST, definicion de oraculos economicos y de mayoria de edad, y restauracion verificada ante fallos y cancelaciones. No se habilita un ejecutor que pueda escribir sin esos requisitos.

Comandos: `node --test e2e/transactional/rpc115-oracle.test.cjs` y `node e2e/transactional/v110-readiness.cjs`.

No se modifica el workflow de lectura ni el backend. Se incorpora una prueba automatizada adicional al workflow manual de preflight para que genere un informe JSON/MD y detecte regresiones en el oraculo.
