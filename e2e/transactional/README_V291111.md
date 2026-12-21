# V291.111 — Inventario de fixture y límites de certificación

Esta entrega NO ejecuta RPC 115 ni modifica datos. Amplía el workflow manual de TEST con un inventario PostgreSQL de solo lectura y un informe V111_DISCOVERY.json. La selección de inscripción requiere acreditar propiedad TEST-S mediante su registro; no basta con que el nombre contenga TEST. La autenticación JWT y cualquier operación transaccional quedan bloqueadas hasta implementar aislamiento y verificación de efectos externos. No cambiar backend, DEMO ni el gate certificado.
