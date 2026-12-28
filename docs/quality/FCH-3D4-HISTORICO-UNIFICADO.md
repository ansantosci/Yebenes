# FCH-3D.4 - Auditoria y correccion del historico administrativo (V96.6.84)

## Hallazgo reproducible en el codigo fuente

`openRemoteAdminPlayer` construia `#playerHistory` solamente con:

- `historico_estados_inscripcion` (cambios de estado);
- `representationHistory` (inicio/fin de representacion).

La asignacion/reasignacion de equipo **ya** genera `auditoria` con accion `perf01a_cambiar_equipo`, en migracion 112 mediante la fachada 115. La desactivacion/reactivacion **ya** genera `auditoria` con accion `perf01a_cambiar_actividad_jugador` en la migracion 112, a traves de la fachada 118. No era una ausencia de escritura de auditoria en estas rutas, sino de su consulta y presentacion. La tabla `auditoria` no tiene SELECT general para Club: el baseline solo concede la politica `auditoria_admin_read` al rol administrador. Por eso no se debe leer directamente desde el navegador.

## Correccion propuesta

Migracion 119: RPC de **solo lectura** `obtener_historial_administrativo_jugador_v1(inscripcion, persona_rol)` con comprobacion de `auth.uid()`, rol activo del titular y capacidad `players.manage` asociada **a la concesion concreta** del perfil elegido. `SECURITY DEFINER` y search_path vacio, EXECUTE solo `authenticated`. Proyecta campos controlados sin exponer JSON de auditoria ni alterar RLS o escrituras:

- Cambios de estado, desde `historico_estados_inscripcion`.
- Cambios de equipo desde `auditoria` (accion `perf01a_cambiar_equipo`), con nombres anterior/nuevo y motivo.
- Asignaciones antiguas sin auditoria equivalente, marcadas como historicas y deduplicadas.
- Activaciones y desactivaciones desde `auditoria` (accion `perf01a_cambiar_actividad_jugador`).

El frontend sigue incluyendo representaciones (fuente ya existente), ordena eventos por fecha e imprime fecha/hora cuando el dato tiene marca temporal, operador conocido y motivo. Todo dato externo pasa por `esc`. El historial del jugador es exclusivo del Club/Administrador autorizado: no se expone el registro de auditoria a familias o adultos por RPC.

**Limites:** eventos anteriores sin traza escrita no pueden reconstruirse. En algunos registros antiguos el actor puede ser desconocido. La actividad es del jugador y aparece en su ficha independientemente de la temporada de la inscripcion; equipo y estados se filtran por inscripcion. La consulta de asignaciones anteriores no implica que existiese un evento de cambio manual validado en ese momento.

## Observaciones: aclaracion funcional

En la ficha administrativa, el control visible es **Solicitar correcciones** (`#returnMessage`). Su texto se almacena en `inscripciones.observaciones` mediante `solicitar_correcciones_inscripcion`, y aparece al tutor o al jugador adulto durante `devuelta_familia`. **No equivale a notas privadas permanentes del Club.** El comentario del historico es otra cosa; las observaciones de pagos pertenecen a la economia. No se crea un campo nuevo ni se publican notas internas a familias.

## Validacion, despliegue y criterios de cierre

1. Aplicar paquete sobre HEAD real y comprobar version 96.6.84; `node --check app.js` y bateria Node. No modificar FAST/FULL, CI-ORCH ni Action 03.
2. Commit/push DEVELOP, luego `DEVELOP_BACKEND_PREVIEW` para instalar migracion 119 y ejecutar contrato SQL 119 en TEST.
3. La Action 03 existente incluye una prueba de lectura SQL dentro de los savepoints de FCH-3D.4 (actividad real e insercion de una traza sintetica de equipo para probar la proyeccion; rollback total). No es un test de cambio positivo de equipo con JWT real.
4. Promocionar por `DEVELOP_TO_TEST` tras gates; validar en TEST con perfil Club: cambiar equipo, desactivar/reactivar, abrir historico y ver transiciones, fecha/hora, motivo y responsable. No probar escrituras sobre inscripciones reales si existe TEST-S.
5. Confirmar rechazo de perfil sin `players.manage`; registrar los resultados con SHA y artefacto. **No marcar certificado remotamente antes de esas evidencias.**

No se introducen nuevos modos de release, perfiles backend aislados ni tablas de auditoria paralelas. El flujo de inscripciones, seis estados, modales y automatismos de ficha siguen intactos.
