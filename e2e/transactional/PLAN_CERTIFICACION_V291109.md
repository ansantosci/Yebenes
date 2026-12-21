# V291.109 — Cierre de diagnostico remoto y puerta de entrada transaccional

## Evidencia incorporada

- La funcion de transicion en TEST es `public.procesar_mayorias_edad()`; no `procesar_transicion_mayoria_edad`.
- `yebenes_audit_reader` tiene USAGE en `cron` y SELECT en `cron.job`, pero obtiene cero filas. No es evidencia de inexistencia del Cron: puede intervenir filtrado por propietario/visibilidad. La ejecucion diaria ya fue acreditada por la bateria independiente.
- RPC 115 v1 y v2 existen. Ninguna prueba funcional de escritura ha sido certificada.

## Contrato de la siguiente fase: ejecucion transaccional

1. **Aislamiento:** identidad autentica TEST con `players.manage`, otra sin capacidad; inscripcion, equipos y estado economico sinteticos, exclusivos y verificables.
2. **Control previo:** identificar IDs y revision CAS, registrar instantanea completa (inscripcion, asignacion, historico, operaciones idempotentes, economia y colas de notificaciones); rechazar datos no etiquetados como fixture.
3. **Prueba autorizada:** ejecutar la fachada v2 con JWT autentico; validar revision y equipo final, una unica auditoria y el oraculo economico especificado por la regla de negocio.
4. **Idempotencia:** repetir clave y payload; comprobar respuesta y ausencia de efectos adicionales.
5. **CAS:** enviar revision antigua con clave nueva; exigir rechazo sin cambios.
6. **ACL:** identidad sin permiso; exigir rechazo sin cambios.
7. **Mantenimiento:** fixtures separadas a ambos lados de los umbrales de edad; verificar roles, representacion, requisitos y colas, sin disparar correo externo.
8. **Restauracion:** preferir transaccion rollback si toda la operacion usa la misma conexion; si se usa HTTP/JWT, exigir restauracion especifica, verificable, autorizada y segura ante interrupcion. No asumir que rollback revierte efectos externos.
9. **Activacion:** workflow manual separado; deshabilitado hasta que se aprueben fixtures, credenciales minimas y oraculos. El workflow diario de solo lectura no cambia.

**Estado:** especificacion verificable preparada; ejecucion transaccional NO IMPLEMENTADA / NO CERTIFICADA. No ejecutar escrituras por el mero hecho de disponer de datos sinteticos.
