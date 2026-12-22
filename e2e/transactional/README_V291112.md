# V291.112 — Elegibilidad de fixture RPC 115 (solo lectura)

El workflow consulta exclusivamente Supabase TEST mediante la URL administrativa existente, dentro de una transacción `BEGIN READ ONLY` terminada con `ROLLBACK`. No modifica el backend, los datos, los permisos ni DEMO. No publica IDs de jugadores ni inscripciones.

`V112_FIXTURE_SELECTION.json` devuelve el número de inscripciones TEST-S que tienen una única asignación abierta, jugador activo, estado permitido y al menos un equipo activo alternativo de la misma temporada y categoría.

**Límite:** una inscripción elegible no es necesariamente una fixture exclusiva. La prueba transaccional autenticada permanece BLOQUEADA hasta demostrar aislamiento, ausencia de efectos externos y restauración. No se afirma certificación funcional.
