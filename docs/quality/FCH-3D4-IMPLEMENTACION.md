# FCH-3D.4 — Administración transaccional y modales existentes

## Baseline y alcance

Fuente de código: `Yebenes_develop(20261228-180141).zip`, `develop` en `a2d34bc` (96.6.82). Candidato generado: 96.6.83. No se han ejecutado migraciones en Supabase ni hecho commits, pushes o promociones. La certificación FCH-3D.3 (#11, 13/13, RESET final verificado) es una evidencia independiente y previa.

## Decisiones funcionales aprobadas

- Conservar exactamente las seis opciones del Club: `pendiente_revision_inicial`, `devuelta_familia`, `datos_validados`, `documentacion_validada`, `lista_para_federar` y `ficha_tramitada`. `cancelada` no se añade al selector.
- Para estados derivados, verificar en el servidor las condiciones de documentación, equipo vigente y economía; **RRMM no es una condición de ficha federativa**.
- En conflicto de `perf01a_revision`, rechazar sin escribir ni sobrescribir, comunicar mediante el modal existente y exigir recargar.
- Conservar correcciones para tutores vigentes y jugadores adultos autorrepresentados, incluida la notificación de la RPC existente, el retorno a revisión y el histórico.
- Observaciones de inscripción y comentario de histórico son campos diferentes.
- Respetar capacidades acumulativas de los roles vigentes en backend; el perfil UI sigue delimitando navegación y contexto, pero no se presenta como aislador backend.

## Cambios técnicos

- Migración **118**: fachadas `perf01a_cambiar_estado_inscripcion_autorizado_v2` y `perf01a_cambiar_actividad_jugador_autorizado_v2`; SECURITY DEFINER, `search_path=''`, EXECUTE solo authenticated. Mantiene cerradas las RPC internas 112 y reutiliza su lógica. Las escrituras de estado y observaciones, historia y auditoría se realizan en una transacción SQL. El retorno a familia llama a la RPC establecida de correcciones, sin duplicar envío/selección de destinatario.
- La revisión de inscripción se toma del dato visible y se valida con CAS. La revisión de jugador es independiente y la RPC de actividad delega en la implementación v1 para conservar baja/alta y auditoría.
- `app.js`: reemplazo del UPDATE directo de estado, histórico separado y UPDATE directo de actividad por RPCs. Mantiene la vista y actualiza datos tras escribir.
- Mensajería: los `alert()` y `confirm()` nativos existentes en app.js se redirigen al mismo `appConfirmModal`; los tres `prompt()` nativos reciben entrada de texto en ese mismo modal. Se añade una cola para que avisos y confirmaciones no se solapen. No se crea un segundo componente modal.
- Test YEB-FAM-08 actualizado para verificar el mensaje de edad en el modal existente, sin descartar la validación.

## Pruebas y estado

- Ejecutadas localmente: 86/86 pruebas Node de certificación, release y contratos; `node --check app.js` y `node --check e2e/tests/12-yeb-familias.spec.js`: PASS.
- Incluye contrato SQL de migración 118, contratos de presencia de guards e interacción funcional aislada con el modal. **No se ha aplicado 118 a una BD**. El contrato SQL es posterior a migrar, no acreditación de ejecución real.
- Antes del cierre: desplegar backend candidato a TEST mediante el circuito existente, comprobar contrato SQL y pruebas positivas/negativas con JWT reales de Club, tutor, adulto, entrenador, CAS, idempotencia, histórico y actividad; ejecutar TEST-S y RESET; correr regresión FAST/FULL y CI-ORCH. No crear workflows ni selectores por funcionalidad.
- Riesgos FCH-3D.3 conocidos no declarados resueltos por 118: referencias Storage sin objeto físico, concurrencia/idempotencia documental estricta.

## Guía de despliegue existente

Con backend y frontend nuevos, **no** usar `FRONTEND_ONLY_TO_TEST`. Un push a `develop` no aplica automáticamente la migración 118 a Supabase TEST. Reutilizar primero el modo de despliegue backend autorizado `DEVELOP_BACKEND_PREVIEW` para TEST y validar su resultado, seguido de CI-ORCH `DEVELOP_TO_TEST` cuando los gates lo permitan; nunca tocar DEMO durante pruebas. Mientras 118 no esté desplegada, las dos nuevas acciones administrativas devolverán error por RPC no encontrada: no introducir fallback inseguro al UPDATE directo.
