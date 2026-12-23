# R13 R6 - RRMM FAST: cierre de lectura y bloqueo previo a DEMO

Fecha: 23/12/2026. Aplicación: 96.6.72. Rama de trabajo: `develop`.
La entrega R13 R6 NO despliega DEMO. Su objeto es pasar un último FULL en TEST y hacer que una promoción posterior a DEMO solo pueda ocurrir cuando existan evidencias completas de la versión y del commit exactos.

## Evidencia precedente, FULL #175 / R13 R5

- Commit observado: `7db9eebc5b288979b1b0904d8bce827fc210bd13`, versión `96.6.71`.
- Gate de regresión certificado: 11/11 PASS. Diagnósticos Playwright: 55 PASS, ocho fallos diagnósticos existentes y dos omisiones.
- `YEB-RRM-01` y `YEB-RRM-02`: PASS en TEST. 386 jugadores, comparación de listado, estados, aptitud, citas e históricos; sin discrepancias registradas.
- Medias de dos mediciones: tradicional 8,45 s y FAST 0,69 s; factor aproximado 12,2x. No equivale a una prueba de concurrencia.
- QUAL-02 #175: 103 hallazgos frente a 102 en #174, incluido incremento de complejidad asociado a la implementación de paginación.
- La vía V115 permaneció READ_ONLY, sin certificar mutaciones; la ejecución padre global no queda acreditada por el paquete de informes aportado.

## Cambios de R13 R6

1. La lectura paginada de RPC/tablas se centraliza en una función con cardinalidad exacta por página y comprobación de interrupción o cambio de total. Las relaciones y el detalle del jugador se leen íntegros, incluso los históricos y las citas canceladas o de no asistencia. Las lecturas mantienen RLS y rol vigente.
2. RRMM FAST es el recorrido de consulta por defecto exclusivamente para el rol Club autorizado en entorno `demo`, **solo después de una promoción oficial**. El resto de roles no ganan permisos. En `develop` y `test` sigue requiriendo `window.YEBENES_RRMM_FAST_PREVIEW=true`.
3. Se mantiene la ruta tradicional como alternativa: ante fallo en la lectura rápida de listado o detalle en DEMO, se desactiva RRMM FAST para ese contexto de identidad y temporada y se intenta el recorrido existente. Para diagnóstico local, `window.YEBENES_RRMM_LEGACY_ONLY=true` fuerza el recorrido tradicional sin alterar la base de datos.
4. Después de guardar o cancelar una cita, si la escritura RPC ya se ha confirmado y falla el refresco posterior, se informa explícitamente de que la operación quedó registrada, sin invitar a reintentar una operación potencialmente duplicada. No se modifican las RPC ni los contratos de escritura.
5. Se añaden los diagnósticos de navegador `YEB-RRM-03` (ficha, pestañas y filtros) y `YEB-RRM-04` (históricos completos de hasta cinco perfiles, incluidas citas canceladas cuando existan). El requisito `YEB-RRM-01` incorpora un umbral de aceleración >3x con dos mediciones por ruta. Son pruebas de solo lectura y **no se declaran certificadas**.
6. Se amplían pruebas unitarias para paginación, límites por rol, recuperación ante lecturas fallidas y diferenciación de RPC confirmada/fallo de refresco. El control de complejidad queda pendiente de medición QUAL-02 #176: reorganizar el código no demuestra por sí solo reducción de advertencias.

## Puerta de promoción automática a DEMO

En el orquestador existente `01 - Promote Yebenes release`, antes de `promote-branch.sh test main`, se comprueba:

- Que el **árbol Git** de TEST coincida exactamente con DEVELOP (no se acepta una TEST parcialmente alineada).
- Que exista un run correcto de `00 - DEVELOP release (FAST or FULL)` para el **SHA exacto** de DEVELOP y su informe de regresión descargable.
- Que el `INFORME.md` de ese run indique gate certificado PASS, versión `96.6.72` y commit correcto.
- Que los resultados Playwright originales `test-results/results.json` indiquen los cuatro casos `YEB-RRM-01`, `02`, `03` y `04` en estado **PASSED en desktop**. Si falta una prueba, está omitida, falla o el artefacto corresponde a otro SHA, **la promoción queda bloqueada**.

Esta puerta complementa, no sustituye, las validaciones preexistentes de versiones, arquitectura, promoción y condiciones de ramas. No activa escrituras ni altera DEMO antes de la promoción autorizada.

## Secuencia de decisión para la siguiente sesión

1. Aplicar R13 R6 en `develop` sobre HEAD `7db9eebc5b288979b1b0904d8bce827fc210bd13` y ejecutar pruebas locales.
2. Confirmar que GitHub Actions ejecuta FULL R13 R6 y recopilar informes completos (regresión, readiness, QUAL-02 y especialmente resultados de `YEB-RRM-01` a `04`). No afirmar PASS por adelantado.
3. Si los cuatro casos, gate certificado y seguridad/versiones están correctos, ejecutar `DRY_RUN` y luego `DEVELOP_TO_TEST` (confirmación `PROMOTE_TO_TEST`) mediante el orquestador existente. Confirmar alineación TEST y repetir `DRY_RUN` antes de la promoción final.
4. Ejecutar `TEST_TO_DEMO` (confirmación `PROMOTE_TO_DEMO`) **solo después del GO documentado**. La nueva puerta valida la evidencia exacta y detiene cualquier promoción insegura.
5. Tras el despliegue, comprobar visualmente acceso Club, listado RRMM, apertura de ficha y ruta alternativa, sin efectuar escrituras clínicas en DEMO.

**Aplazado conscientemente:** certificación E2E transaccional persistente de alta, actualización, resultado, vencimiento y cancelación de cita en TEST-S con teardown. La falta de estas pruebas queda explícita: la promoción de R13 R6 consolida la ruta de lectura y no implica certificación integral de toda la operativa clínica. Los ocho fallos diagnósticos heredados se mantienen como deuda conocida, no como regresiones creadas por R13 R6.

## Ejecución local

```bash
node --test e2e/*.test.cjs e2e/automation/*.test.cjs e2e/transactional/*.test.cjs e2e/scripts/inventory-report.test.cjs scripts/release/rrmm-demo-evidence.test.cjs
python scripts/validate-architecture.py
node scripts/quality/check_perf01a_fast_default.cjs
```
