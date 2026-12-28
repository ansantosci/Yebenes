# FCH-3D.4 — ampliacion permanente de la certificacion TEST-S

Fecha: 2026-12-28. Estado: **runner preparado; ejecucion remota PENDIENTE**.
Referencia: migracion 118, candidate frontend 96.6.83, circuito CI-ORCH sin cambios.

## Principio operativo permanente

No se crean nuevos workflows, dispatch por funcionalidad, selectores de `suite`, modos
FAST/FULL ni mecanismos de promocion. Se agregan verificaciones a la Action existente
`03 - Certify TEST-S transactions (isolated)` y a su informe acumulativo. Cada
feature futura debe seguir el mismo procedimiento.

## Lo que prueba la nueva ampliacion

- Contrato 118 sobre el backend TEST en fase `authorize` (lectura; antes del RESET).
- Identidad TEST-ACCESS real de tutor y entrenador: invocaciones HTTP/JWT negativas
  de ambas fachadas. Usan revision evidentemente obsoleta como proteccion adicional;
  un backend que otorgase permiso por error no deberia alterar datos con esa CAS.
- Invocacion **real de las dos funciones desplegadas en PostgreSQL** dentro de una
  transaccion temporal; el usuario del test se simula mediante claim de sesion SQL
  (como los tests de rollback 115). NO es una prueba positiva con JWT firmado.
- Se ejercitan las seis opciones del selector desde una inscripcion TEST-S en
  revision inicial: `pendiente_revision_inicial` (cambio solo observaciones e
  idempotencia), `devuelta_familia` y `datos_validados` (transicion positiva e
  historico), y `documentacion_validada`, `lista_para_federar`, `ficha_tramitada`
  (rechazos de condiciones no satisfechas). `cancelada` sigue no seleccionable.
- CAS obsoleto; replay identico sin nueva auditoria; auditoria/historico y revision
  final; baja y reactivacion con fechas, motivo y dos eventos de auditoria.
- Cada caso se deshace con SAVEPOINT; al terminar se hace ROLLBACK general y
  comprobacion posterior de estado, revisiones y ausencia de claves idempotentes.
- El ciclo externo de RESET inicial, resto de regresiones, RESET final, verificacion
  y veredicto bloqueante se conserva completo y sin ninguna modificacion.

## Lo que NO prueba este paquete

- Transiciones **positivas** hacia `documentacion_validada`, `lista_para_federar`
  y `ficha_tramitada` cuando la documentacion/economia/equipo ya estan listos.
  Aqui se prueban los bloqueos; no se deben declarar certificadas las promociones.
- Invocacion **positiva** de RPC por HTTP con JWT firmado: para conservar rollback
  sin residuos, los positivos se realizan en SQL con identidad de sesion simulada.
- Concurrencia con dos conexiones simultaneas y notificaciones externas.

Estos tres puntos siguen pendientes si el alcance final de FCH-3D.4 exige su
certificacion. No inventar PASS ni confundir un SUCCESS de workflow con cobertura total.

## Seguridad y recuperacion

El runner verifica `SUPABASE_TEST_PROJECT_REF` y el hostname del DB TEST usando
los validadores existentes; selecciona exclusivamente inscripcion **y** jugador
registrados en `private.test_dataset_entities` con `dataset_id='TEST-S'` y un rol
activo de la cuenta TEST-ACCESS del Club. No usa service_role. Los positivos se
hacen siempre en transaccion PostgreSQL que termina en ROLLBACK, incluso ante error.
Los fallos de assertion no imprimen URL, UUID, tokens ni datos personales.

El archivo `e2e/transactional-report/FCH3D4_TEST_S.json` clasifica explicitamente
`jwt_negative_real`, `positive_sql_claim_simulated`, `rollback_verified` y
`coverage.calculated_positive_not_certified`. El informe se publica dentro del
artifact acumulativo de la Action 03, nunca en un circuito paralelo.

## Validacion y evidencia

Pruebas offline contra snapshot de trabajo del repo: 95/95 PASS; sintaxis JS y
YAML validas. No se conecto a la base de datos TEST desde el entorno de generacion.
**No marcar FCH-3D.4 funcionalmente cerrado hasta revisar el artifact de Action 03**.

La continuidad V291.133 sigue siendo el documento maestro vigente hasta que se
consigne evidencia remota y, en su caso, se completen los tres alcances pendientes.
