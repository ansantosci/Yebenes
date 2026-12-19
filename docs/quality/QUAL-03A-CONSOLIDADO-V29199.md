# QUAL-03A — consolidación de correcciones locales V291.99 / frontend 96.6.68

**Alcance:** código DEVELOP suministrado en ZIP del 18/12/2026, sin escrituras en GitHub ni Supabase, sin SQL nuevo, sin despliegue. Esta entrega es una candidata de integración con pruebas locales; **NO acredita que SonarCloud haya pasado**, ni la eliminación de las 153 incidencias.

## Inventario real recibido

API SonarCloud, `ansantosci_Yebenes`, 4 páginas de 50/50/50/3, total **153** y deuda estimada **1026 minutos**. Categorías: **12 SECURITY**, **141 RELIABILITY**. Severidad de impacto: 43 HIGH, 110 MEDIUM. El detalle individual aportado por el usuario se corresponde con:

| Regla | Alertas | Tratamiento en esta candidata |
|---|---:|---|
| `javascript:S9383` promesas | 78 | 2 rutas de paginación con `.catch`; 76 pendientes de revisión funcional |
| `shell:S7688` | 27 | 27 cambios POSIX `[` → Bash `[[` en 2 scripts; validación `bash -n` |
| `Web:InputWithoutLabelCheck` | 17 | Nombres accesibles para 16 controles identificados (incluye varios de la misma línea; confirmar con Sonar). Los 2 campos sin `id` no se modifican por pertenecer a formularios contextualizados |
| `Web:S6845` | 11 | Se añadieron `role="button"` a 11 tarjetas interactivas con teclado Enter/Espacio ya implementado; `aria-pressed` al cambiar selección |
| `pythonsecurity:S8705/S8707` | 8 | Pendientes de aceptación o corrección individual; los scripts son herramientas CLI que reciben rutas/URL del operador, no endpoints HTTP expuestos |
| `githubactions:S7637` | 3 | Pendientes: SHA de acción Supabase no verificado. No sustituir por SHA inventado ni actualizar versión mayor sin pruebas |
| `javascript:S2871` | 2 | Comparadores `localeCompare` explícitos |
| `javascript:S1523` | 1 | Pendiente de revisión: `vm.runInNewContext` en prueba local, fuente TS tomada del repositorio |
| `javascript:S930` | 1 | Pendiente de contrastar firma de `loadRffmTeam` y llamada antes de eliminar argumentos |
| `javascript:S3403` | 1 | Comparación de unión entero/cadena de paginación; revisar posible falso positivo |
| `javascript:S8786` | 1 | Expresión de nombre de fichero en `app.js`; pendiente de pruebas de equivalencia |
| `javascript:S2757` | 1 | Advertencia sobre `!(` en línea señalada; revisar falso positivo, no sustituir por `!=` sin evidencia |
| `css:S4670` | 1 | Eliminado `\\n` literal delante de comentario CSS |
| `typescript:S8786` | 1 | Corregido en revisión R1 con validador lineal equivalente al patrón original; sin límite nuevo de longitud |

**Precaución de conteo:** una modificación puede resolver más de una alerta o ninguna en el análisis remoto si la regla no reconoce una mejora. No se asigna automáticamente `RESOLVED` en SonarCloud. La clasificación 'código nuevo' (29 alertas) y el ratio de duplicación nuevo (25,51 %) necesitan el informe del Quality Gate y su definición de periodo; las fechas de creación de issues no prueban esa clasificación. El 17 SECURITY histórico de la pantalla anterior no coincide con los **12 SECURITY** de esta API: conjuntos o filtros no equiparados.

## Cambios locales

- `index.html`: nombres accesibles de filtros, buscadores y textarea; semántica interactiva de 11 tarjetas rápidas.
- `app.js`: comparadores y `aria-pressed`; manejo de rechazo en las 2 rutas de paginación, sin cambiar el orden de las operaciones ni su estado de bloqueo.
- `styles.css`: se elimina secuencia `\\n` literal que producía selector `n`.
- `supabase/functions/gestionar-acceso/index.ts` (R1, 19/12/2026): se sustituyó el validador inicial de V291.99 tras detectar que aceptaba `usuario@.es` y `usuario@club.`. El validador final usa partición por `@`, ausencia de espacios y un punto interior en el dominio; es lineal y preserva el contrato del regex anterior, sin imponer el límite de longitud nuevo de la candidata anterior.
- `scripts/release/analyze-promotion.sh` y `validate-frontend-version.sh`: Bash `[[` para comparaciones. Ejecutar solo con Bash, como ya indican sus shebangs.
- `scripts/quality/check_sec_notif_a.py`: obtiene versión esperada de `version.json`, en vez de versión fija obsoleta.
- `app.js`, `index.html`, `sw.js`, `version.json`, `README.md`: actualizados coherentemente a frontend 96.6.68; historial conservado.
- Nuevo test sin red: `scripts/quality/check_qual03a_batch.py`.

## Resultados locales

- `node --check app.js`: PASS.
- `bash -n` de ambos scripts de release: PASS.
- `python scripts/validate-architecture.py`: PASS.
- `python scripts/quality/check_sec_notif_a.py`: 11/11 PASS.
- `node scripts/quality/check_sec_notif_daily.cjs`: 5/5 PASS simulados; no envíos de correo.
- `node scripts/quality/check_perf01a_fast_default.cjs`: PASS.
- `python scripts/quality/check_qual03a_batch.py`: PASS tras integración.
- **R1 correo (19/12/2026):** validación diferencial contra el regex original con **39.549 casos**, incluidos 18 casos nominales, enumeración exhaustiva de cadenas cortas y 20.000 muestras seudoaleatorias: **0 discrepancias**. Comprobados explícitamente `usuario@club.es` (acepta), `usuario@.es` (rechaza) y `usuario@club.` (rechaza). Pruebas ejecutadas sin Supabase ni despliegues.

## Gates pendientes / no equivalencias

1. Nuevo análisis **SonarCloud MAIN** tras validación y promociones regulares DEVELOP → TEST → MAIN, sin acceso directo desde este entorno.
2. HTTP/roles, guardado y regresiones de interfaz en **DEVELOP** y posteriormente **TEST**: foco en filtros, teclado, correo de usuario y paginación.
3. Revisar las **76 promesas** restantes de `S9383` por funcionalidad; no ocultarlas con `void` global sin gestión real de fallos. El resto de reglas no resueltas tampoco debe cerrarse sin evidencia.
4. SHA de `supabase/setup-cli` no verificado: no fijar uno no confirmado ni cambiar acciones con credenciales en este paquete.
5. No se han ejecutado migraciones, ni se ha tocado backend real, DEV/TEST/DEMO, credenciales ni datos.

**Estado:** paquete local consolidado de mejoras conservadoras, **QUAL-03A ABIERTO**. No constituye certificación de SonarCloud ni permiso para promoción automática.
