# PERF-RRMM · R13 R5 · 22/12/2026

## Base y alcance

Base exacta: `develop` HEAD `1a7e6457d478faa1584f691646722de224d806fb` (frontend 96.6.70). Propuesta frontend 96.6.71. Tipo FRONT + E2E/CI de pruebas + documentación; no se modifican SQL/Edge/RLS, credenciales, despliegues ni DEMO. Modo FULL READ_ONLY solicitado en `e2e/certification-request.json`, sin RESET ni operaciones mutantes.

## FULL #174 (evidencia recibida)

- Regresión del 22/12/2026 21:23 UTC: 10/10 gates certificados PASS; Playwright 53 PASS, 8 FAIL diagnósticos y 2 sin ejecutar.
- JWT sintético TEST y ACL de RPC PASS; cron TEST 2/2 activos. V115 HTTP READ_ONLY, `positive_http_write=NOT_RUN`, `certified=false`, `committed=false`, `reset_required=false`.
- QUAL-02: 87 hallazgos de referencia, 102 actuales, `REGRESSION` informativa; no lanzar limpieza de Sonar.
- Los ZIP no contienen el veredicto `summary` del workflow padre; su conclusión SUCCESS/FALLA global queda sin acreditar.

## Cambio funcional acotado

1. La lectura RRMM independiente se puede ejercer temporalmente bajo el flag de memoria de preview en TEST y DEVELOP, para poder contrastarla con JWT sintético. Sigue desactivada por defecto y denegada en DEMO y a perfiles no autorizados.
2. La RPC autorizada de participación y las relaciones médicas se leen completamente con paginación. Relaciones: hasta 80 IDs por lote y hasta 500 filas por página, total exacto, orden determinista por fecha e ID; si una página o su cardinalidad no son coherentes, se aborta la publicación del snapshot.
3. Se conserva la carga de detalle del jugador seleccionado, los permisos de frontend, las reglas de aptitud clínica y los formularios existentes; no hay cambios de escritura.

## Pruebas y evidencias

- FAST: contratos RRMM y paginación/guardas 1000+ bajo Node, sin acceder a Supabase.
- FULL: `YEB-RRM-01` realiza la comparación JWT en TEST de todos los jugadores activos, su nombre/categoría/equipo, resultados médicos, estados y aptitud, citas y detalle; dos tiempos de carga por ruta alternados. `YEB-RRM-02` verifica que entrenador no puede activar la ruta.
- Los casos RRMM Playwright son **diagnósticos**. Su evidencia contiene solo recuentos, motivos agregados y duraciones, nunca IDs de jugadores o tokens.
- El artefacto existente de regresión añade `INVENTARIO_FUNCIONAL.md` y `inventario-funcional-ejecucion.json`. La ejecución deja constancia de cada prueba, fecha, referencia y grado de certificación; los mismos 36 IDs de backlog permanecen estables.
- Se mantiene pendiente alta/edición/cancelación RRMM con escritura controlada y RESET; ningún PASS local puede certificar esas rutas.

## Validación local y criterios de aceptación

Desde el HEAD exacto y el ZIP aplicado en la raíz:

```bash
node --check app.js
node --check e2e/tests/20-yeb-rrmm-parity.spec.js
node --test e2e/*.test.cjs e2e/automation/*.test.cjs e2e/transactional/*.test.cjs e2e/scripts/inventory-report.test.cjs
python scripts/validate-architecture.py
git diff --check
```

La certificación real de paridad, datos y latencia ocurre solo tras push y nueva ejecución FULL del workflow `00 - DEVELOP release (FAST or FULL)` con usuario sintético TEST. El gate certificado debe permanecer verde aunque un caso diagnóstico falle; en ese caso se analizará el JSON del Playwright y **no** se habilitará RRMM FAST por defecto. No repetir pruebas manuales ni usar DEMO como entorno de prueba.
