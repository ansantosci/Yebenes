# Protocolo de implantación en el proyecto Yébenes

**Rama/entorno:** instalar en `develop` y ejecutar siempre contra Supabase TEST (`eenzhtnwnimpqurjpaok`). No llevar a `main` hasta revisar calidad y secretos.

**Orden de certificación:**

1. Ejecutar `npm run check:source` sobre la versión concreta y resolver cualquier desacoplamiento de versiones o configuración.
2. Ejecutar `npm run audit` sin credenciales: detectar regresiones públicas, responsive, JavaScript y accesibilidad.
3. Confirmar que el workflow `Bootstrap Supabase TEST access users` se ha ejecutado y que se mantiene el dataset `TEST-S v1.1` (no lanzar RESET sin necesidad). Suministrar `E2E_TEST_PASSWORD` solo en `.env` local.
4. Ejecutar `npm run audit` con el secreto sintético. Auditar especialmente roles, estado visible, lectura de fichas de jugadores, flujo de tutor, equipos del entrenador, RRMM y equipaciones. Corregir fallos reales o ajustar oráculos tras comprobar el comportamiento previsto.
5. Decidir si se autoriza el caso único reversible `npm run test:write`; confirmar restauración.
6. Conservar `audit-report/MATRIZ_RESULTADOS.md` como evidencia de la versión; la matriz indica exactamente los escenarios no cubiertos. Adjuntar HTML/trace solo si no contiene datos sensibles.

**Criterio para declarar una entrega conforme:** no presentar porcentaje global de “la web funciona” mientras los escenarios `YEB-PEN-*` sigan en `NO_IMPLEMENTADO` y mientras los E2E autenticados sigan en `NO_EJECUTADO`. La validación funcional completa exige ampliar el dataset y controlar efectos secundarios reales.
