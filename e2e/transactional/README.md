# V291.107 - Puerta de seguridad para certificación transaccional

Este corte añade un workflow manual de **preflight**, sin credenciales ni conexión remota. No ejecuta operaciones de negocio. Su verde significa únicamente que el preflight terminó correctamente, no que RPC 115 esté certificada.

La certificación transaccional requiere diseñar primero una fixture TEST aislada, identidad real con permisos mínimos, oráculos de CAS, idempotencia, histórico, economía y mayoría de edad, y una estrategia de rollback verificada incluso ante fallos. La ejecución con `yebenes_audit_reader` está expresamente excluida.

La transacción `BEGIN ... ROLLBACK` puede ser útil para ensayos SQL, pero no sustituye pruebas de persistencia confirmada entre sesiones ni cubre por sí sola efectos externos (HTTP, SMTP o colas). No se habilita ninguna escritura remota en esta entrega.

Para ejecutar localmente: `node --test e2e/transactional/preflight.test.cjs && node e2e/transactional/preflight.cjs`. Las evidencias aparecen en `e2e/transactional-report/` (no incorporar al commit).

## V291.108 - Evidencia de catalogo real en TEST

El workflow manual ejecuta `live-readiness.cjs` usando el secreto de lectura ya existente. Comprueba contexto `READ ONLY`, catalogo de las cuatro funciones criticas y el historial individual del Cron diario. El informe `live-readiness.json` no contiene credenciales ni datos de jugadores. Esta comprobacion **no invoca RPC**, no escribe y no certifica efectos. Un fallo de conectividad hace fallar el paso y deja evidencia `BLOCKED`, sin convertirlo en una regresion funcional. La siguiente fase requiere fixture, identidad JWT real y oraculos antes de habilitar escrituras.
