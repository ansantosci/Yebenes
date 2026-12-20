# Regresión dirigida RPC + Cron — V0.4

**Fuente:** DEVELOP 96.6.68 (ZIP 20/12/2026) y continuidad V291.101. No se modifican archivos de la aplicación, backend, cron ni DEMO. No es una certificación E2E.

## Ejecutar localmente
Desde `C:/Proyectos/Yebenes` (con la carpeta `e2e` copiada):

```bash
node --test e2e/regression/contracts.test.cjs
node scripts/quality/check_sec_notif_daily.cjs
python scripts/quality/check_sec_notif_a.py
```

Para el conjunto Playwright existente, configurar `e2e/.env` con TEST y usuarios sintéticos, instalar dependencias en `e2e`, y ejecutar `npm run audit`. No ejecutar `test:write` sin preflight y plan de restauración.

## Gate de RPC y cron real (NO EJECUTADO)
1. Confirmar visualmente Supabase TEST y ejecutar `catalogo_test_readonly.sql` una sola vez. No copiar datos sensibles.
2. Verificar 6 firmas y privilegios esperados: fachada v2 ejecutable para authenticated, tres v1 no ejecutables, dos RPC diarias restringidas a servicio. Verificar dos jobs TEST activos sin duplicados. Un resultado diferente es diagnóstico, no parche automático.
3. Recoger la primera ejecución diaria TEST (05:00 UTC) y correlacionar cron.job_run_details, net._http_response y logs Edge. Exigir cuerpo `ok=true` y ambas RPC sin error; HTTP 200 solo no basta para validar cambios de negocio. No lanzar el cron manualmente.
4. Para pruebas mutantes de mayoría de edad, crear antes fixture aislado, inventario de efectos y rollback; ejecutar en clon desechable o TEST con aprobación explícita. Probar 16-18 sin correo, avisos 90/30, 18 con/sin correo, representaciones, roles, auditoría, reintentos y no duplicados.
5. RPC v2: pruebas con JWT de Club y Entrenador, CAS obsoleto, reintento con misma clave, idempotencia, auditoría, cuota y visibilidad de plantilla. Usar cuentas TEST-ACCESS; no service_role en navegador. No lanzar escrituras por defecto.

## Riesgos detectados al revisar fuente
- `app.js` conserva UPDATE directo a `jugadores` en `toggleRemotePlayerActive`, fuera de RPC CAS: deuda conocida GAP-CAS-LEGACY, no incidencia de datos demostrada.
- `saveRemoteTeamAssignment` genera UUID de idempotencia por intento. Un retry manual genera clave nueva; no demuestra idempotencia cross-request.
- El cron diario invoca dos RPC en llamadas separadas: HTTP 500 ante error no implica rollback conjunto de ambas.
- SEC-NOTIF-B: la reserva atómica y los reintentos SMTP siguen sin certificar.

## Sonar
Mantener foto MAIN 19/12 como baseline. Ejecutar los checks de sintaxis/guardrails existentes; revisar Quality Gate y issues de código nuevo en SonarCloud solo si hay un nuevo análisis disponible. Este paquete **no ejecuta SonarScanner** ni declara Quality Gate PASS. No integrar limpieza masiva QUAL-03A/03B.

## Matriz de evidencia
| ID | Control | Estado inicial |
|---|---|---|
| REL-115 / ACL-ASSIGN | Contrato SQL y frontend | PREPARADO, ejecutar local |
| SEC-NOTIF-DAILY | Simulación 5 casos | PREPARADO, ejecutar local |
| RELEASE-OPS | Cron diario TEST, cuerpo y efectos | PENDIENTE runtime |
| SEC-NOTIF-B | concurrencia SMTP / recuperación | PENDIENTE |
| FUNC-01 | corrección → validación → documentación → equipo → entrenador | PENDIENTE E2E |
| QUAL-03A | no regresión de calidad respecto MAIN | PENDIENTE nuevo análisis |
