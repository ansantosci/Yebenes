# Yébenes · Auditoría automática V0.5

Este paquete **no modifica la web, migraciones, Cron ni datos de negocio**. El login sintético TEST genera sesiones normales de Supabase Auth (puede actualizar metadatos de autenticación). Vinculado al maestro V291.101: REL-115, ACL-ASSIGN, RELEASE-OPS, SEC-NOTIF-DAILY/A/B, FUNC-INSCR-E2E, BIGBANG-FICHAS y QUAL-03A. La fuente del ZIP es DEVELOP 96.6.68, corte 20/12/2026; antes de integrar, contrastar con el HEAD remoto actual.

## Una ejecución y un informe

En GitHub (cuando el workflow ya figure en la rama por defecto): **Actions > Yebenes | Regresion automatica TEST (solo lectura) > Run workflow**, rama `develop`.

Se ejecuta tras cambios relevantes en `develop`; **la programación diaria solo funcionará cuando el workflow esté también presente en la rama por defecto de GitHub**. La ejecución programada comprueba `develop` a las 06:20 UTC (después del cron diario de las 05:00 UTC). *No ejecuta el cron; consulta su historial.*

Para ejecutar localmente (primera vez):

```bash
cd /c/Proyectos/Yebenes/e2e
npm install --ignore-scripts
npx playwright install chromium
npm run audit:ci
```

Informe: `e2e/regression-report/index.html`, `e2e/regression-report/INFORME.md` y `e2e/regression-report/reporte.json`; evidencias de tests individuales: `e2e/playwright-report` y `e2e/audit-report`.

Para comprobar que el generador funciona sin Internet ni dependencias de navegador:

```bash
cd /c/Proyectos/Yebenes/e2e
npm run audit:offline
```

> En el informe *NO EJECUTADO* significa que no se ha probado, no que la prueba haya pasado. *NO IMPLEMENTADO* no equivale a cobertura. *DIAGNOSTICO* es evidencia parcial, no E2E completo.

## Configuración inicial de secretos GitHub Actions

Todos **opcionales para arrancar**, pero sin ellos el informe refleja cobertura incompleta:

* `TEST_APP_USER_PASSWORD`: contraseña compartida de las cuentas **sintéticas** TEST-ACCESS existentes (ya utilizada por el workflow bootstrap). Nunca emplear contraseñas de usuarios reales. Permite Playwright y lectura RPC `mis_capacidades` con JWT firmado.
* `YEB_TEST_READONLY_DATABASE_URL`: URL PostgreSQL **de un rol de solo lectura** apuntando únicamente al proyecto TEST (`eenzhtnwnimpqurjpaok`). Acepta host `db.eenzhtnwnimpqurjpaok.supabase.co` o pooler con usuario que termine en `.eenzhtnwnimpqurjpaok`. **Rechaza `postgres`, `service_role`, `supabase_admin` y `authenticator`;** usar rol dedicado `yebenes_audit_reader` con permiso exclusivamente de lectura. El runner fuerza `default_transaction_read_only` y `BEGIN READ ONLY` y deniega cualquier otra dirección. No reutilizar la conexión `postgres` administradora: provisionar una credencial limitada a SELECT en catálogos y vistas necesarias (`cron.job`, `cron.job_run_details`, pg_catalog).
* `SONAR_TOKEN`: token de solo lectura SonarCloud del proyecto `ansantosci_Yebenes`. Consulta Quality Gate de MAIN, sin lanzar análisis ni marcar issues. Si el proyecto es público y accesible sin token, la configuración puede ampliarse posteriormente, pero el runner no presume acceso.

No se necesitan ni utilizan `service_role`, `CRON_SECRET`, claves SMTP, passwords de producción ni JWT fijados. **Nunca** poner credenciales en `.env.example`, workflow, logs ni documentos.

## Alcance realizado vs pendiente

**Automatizado hoy:** controles de sintaxis/arquitectura; contratos de RPC 115; simulación de 5 casos del cron; contratos SEC-NOTIF-A; FAST Fichas; catálogo remoto de seis permisos; presencia/programación de dos cron; ejecución reciente según `cron.job_run_details`; login JWT sintético + `mis_capacidades`; Playwright de lectura con navegador Chromium; consulta informativa de Sonar MAIN; informe único HTML/MD/JSON e indicadores por ID.

**Aún no certificado:** efectos funcionales de las dos RPC del cron de mayoría de edad, correlación individual de cuerpo HTTP de cron diario, RPC de asignación real con CAS/reintentos/conflictos bajo dos clientes y persistencia, idempotencia SMTP concurrente, flujo completo FUNC-01, mutaciones y restauración E2E. Estos aparecen como NO IMPLEMENTADO, no como PASS.

**Interpretación del cron:** `cron.job_run_details.status=succeeded` demuestra que se ejecutó el comando del job. No prueba que cada RPC haya completado sus efectos ni que se haya enviado un correo. `net._http_response` no asegura vinculación al job diario. Se exigen trazas/auditoría correlacionable de Edge y postflight de datos aislados antes de certificar RELEASE-OPS.

## Seguridad del repositorio y publicación

La carpeta `e2e/` se versiona en GitHub pero el workflow `pages-multi-environment.yml` solo copia explícitamente los archivos web y `assets/`; no publica `e2e/`. El nuevo workflow no modifica ese despliegue. El servidor local E2E inyecta `window.YEBENES_ENVIRONMENT="test"` justo antes de `config.js` (sin modificar `index.html`), ya que `/` normalmente selecciona DEMO; el navegador bloquea accesos a otros proyectos Supabase. Los informes, tokens y capturas no se versionan. En CI se deshabilita trace/video de Playwright para no archivar headers o tokens de sesión; se conservan únicamente capturas en errores, que pueden incluir el dataset sintético TEST. Proteger los artefactos. Los artefactos de GitHub se conservan 7 días: proteger accesos a Actions.

**Sin autorización para mutar datos de negocio de TEST:** el runner establece `E2E_ENABLE_WRITES=NO` y el interceptor Playwright impide operaciones de negocio. No llama `cron.schedule`, `net.http_post`, Edge mantenimiento, APIs de cambio de equipo, migraciones, ni `supabase reset`.

### Resultado/exit code

Si una comprobación falla, proceso sale con exit code 1. En GitHub Actions, `npm run audit:ci` exige los gates de RPC/catálogo/Cron, JWT y Playwright: si no se pudieron ejecutar, devuelve 2 (workflow rojo, informe **INCOMPLETO**) y **el artefacto se publica igualmente**. `SONAR_TOKEN` es opcional; las pruebas funcionales aún no implementadas se muestran como pendiente, sin certificación E2E. `npm run audit` genera informe y solo falla en aserciones; `npm run audit:strict` también falla ante cualquier omisión o caso no implementado.

### Integración segura

1. Copiar `e2e/` y `.github/workflows/yebenes-regresion-automatica.yml` desde el ZIP conservando rutas. No sobrescribir código web ni SQL existente. Comparar si la carpeta `e2e/` ya contiene trabajo posterior y fusionar cambios, no reemplazarla indiscriminadamente.
2. En `develop`: `git status --short`, `git diff --stat`, `git add e2e .github/workflows/yebenes-regresion-automatica.yml`, revisar y crear commit; sin promover a `test`/`main` para arrancar las pruebas.
3. Ejecutar workflow desde la rama `develop` y abrir el ZIP de artifacts, archivo `regression-report/index.html`. El paso de instalación npm necesita Internet en el runner GitHub, que este entorno de preparación no tiene.
4. No considerar solucionados los backlog REL-115, SEC-NOTIF-DAILY o FUNC-01 hasta pruebas mutantes supervisadas y verificaciones reales de efectos y permisos.

**Nota GitHub:** `workflow_dispatch` y `schedule` requieren normalmente que el archivo de workflow exista en la rama por defecto (`main`). El primer `push` a `develop` puede ejecutar el workflow desde esa rama; no promover ni tocar Supabase DEMO. Para activar Run workflow/programación, publicar el fichero de CI en `main` cuando el flujo de promoción lo permita; el `checkout` del workflow se fija a `develop` (salvo push, que usa el commit del evento), por lo que seguirá probando TEST. La presencia del workflow en `main` no implica desplegar `e2e/` con Pages.


## Seguimiento de backlog V291.105

Cada ejecución genera `regression-report/backlog-cobertura.json` y `BACKLOG_COBERTURA.md` con los 37 IDs del maestro, evidencia asociada y siguiente acción. No cambia el gate certificado ni ejecuta escrituras. Los estados de backlog son conservadores: un PASS de catálogo no certifica una transacción. Adjuntar el ZIP del artefacto de Actions para analizar los fallos y preparar el siguiente test.


### V291.106 - evidencias de RPC 115 y mantenimiento diario

Se añaden tres casos diagnósticos al informe existente: `RPC115-READ-EVIDENCE`,
`DAILY-RPC-READ-EVIDENCE` y `DAILY-RUN-READ-EVIDENCE`. Consultan únicamente
catálogo SQL y `cron.job_run_details` a través del snapshot de auditoría TEST.
No ejecutan RPC de negocio, no escriben datos y no forman parte del gate certificado.
Las coincidencias textuales en definiciones no demuestran CAS, idempotencia ni efectos.
Para certificar transacciones se requiere una fixture aislada y autorización explícita.
Ejecutar comprobación local: `node --test e2e/automation/read-evidence.test.cjs`.
