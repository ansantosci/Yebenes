# V0.5 - UN SOLO INFORME AUTOMATICO

**La guia actual para GitHub Actions y la ejecucion consolidada esta en `automation/README.md`.** El comando nuevo es `npm run audit` (o `npm run audit:ci`); genera `regression-report/index.html`, `INFORME.md` y `reporte.json`. El resto de este README describe los tests originales V0.2 y no sustituye la nueva auditoria de RPC/Cron/Sonar.

# Yébenes · Batería continua de pruebas (TEST-ACCESS) · V0.2

**Fuente revisada:** `Yebenes_develop(20261220-092107).zip`, frontend V96.6.68 (20/12/2026). **Este paquete solo contiene archivos nuevos bajo `e2e/`**; no modifica el frontend ni Supabase.

## Qué aporta

- Playwright para escritorio Chrome, Android emulado (Pixel 7) y Safari iPhone emulado.
- Casos reales de acceso y lectura en Supabase **TEST** con las identidades del dataset **TEST-ACCESS**: Club, Entrenador, Tutor/Familia, Jugador adulto y Multiperfil (Club/Entrenador/Jugador).
- Recorridos de las vistas de Fichas, RRMM, Estructura, Entrenadores, Personas, Patrocinadores, Equipaciones, Histórico, Mis plantillas y RFFM en caché, sin pulsar acciones de actualización externa.
- Registro familiar, DNI propio de menores, correo a partir de 16 años, imposibilidad de registrar un adulto como menor; diálogos Cancelar/Escape, filtros, perfil y cambio de roles.
- Un caso real de **edición, recarga, verificación y restauración** del teléfono en la Persona sintética del tutor. **Desactivado por defecto**; nunca es transaccional/atómico: si falla la restauración, el informe marca **ALERTA**.
- Aislamiento: antes de cargar `config.js` se fuerza TEST; un interceptor bloquea cualquier otro proyecto Supabase, impide mutaciones en modo lectura y descarta telemetría de sesión. Incluso al activar `@write` solo se autoriza el PATCH de `personas` en el caso declarado.
- Informes de Playwright + `audit-report/MATRIZ_RESULTADOS.md`: **CORRECTO / FALLO / NO_EJECUTADO / NO_IMPLEMENTADO**. Los casos saltados NO suman a los correctos.

## Instalación única (Git Bash · Windows)

Extrae la carpeta **`e2e/`** de este ZIP directamente en `C:/Proyectos/Yebenes/`, donde existen `index.html`, `app.js`, `config.js` y `supabase/` de `develop`.

```bash
cd /c/Proyectos/Yebenes/e2e
npm install
npx playwright install chromium firefox webkit
cp .env.example .env
```

Edita `.env`. Mantén `E2E_BASE_URL=http://127.0.0.1:8787`, `E2E_SOURCE_DIR=..` y `E2E_ALLOWED_HOSTS=127.0.0.1,localhost`.

Para activar pruebas reales de roles, añade **solo localmente**:

```dotenv
E2E_TEST_PASSWORD=<contrasena TEST-ACCESS desde el secreto TEST_APP_USER_PASSWORD>
```

El secreto está definido en GitHub para los usuarios TEST-ACCESS del proyecto; este paquete no puede leer GitHub Secrets ni contiene esa contraseña. Si no está configurado, **las pruebas de negocio se marcan NO_EJECUTADO**. Los TEST-ACCESS deben haberse inicializado mediante el workflow de bootstrap y el dataset TEST-S debe haberse cargado con BASELINE. Si la contraseña no es conocida, no uses usuarios reales: prepara un mecanismo local seguro para suministrarla sin versionarla.

### Un solo comando

```bash
npm run audit
```

El script sirve el **código local** de Yébenes por el puerto 8787, ejecuta la batería y genera el informe. Para consultar resultados:

```bash
npm run report
cat audit-report/MATRIZ_RESULTADOS.md
```

Otros comandos:

```bash
npm run check:source   # Contratos estáticos sin Playwright y sin red
npm run test:public    # Alta y login sin credenciales (no escribe)
npm run test:business  # Recorridos autenticados en escritorio, sin escrituras
npm run test:smoke     # Smoke y navegación
npm run test:wide      # Todos los perfiles de navegador
npm run coverage       # Regenera matriz desde el último JSON
```

Los móviles son **emulaciones**, no terminales reales. Los navegadores necesitan Internet para descargar el SDK de Supabase desde jsDelivr y consultar el backend TEST.

### Escritura reversible de TEST (solo con autorización consciente)

**Tras comprobar una ejecución completa de solo lectura**, añade estas líneas a `.env`:

```dotenv
E2E_ENABLE_WRITES=YES_TEST_ONLY
E2E_WRITE_CONFIRM=SOLO_TEST_SINTETICO
```

Ejecuta **solo** `npm run test:write` y vuelve a deshabilitar esas variables al acabar. La prueba cambia únicamente el teléfono de `tutor.test@yebenes.test` a un valor sintético, recarga la web, verifica la persistencia, restaura el valor previo y recarga para comprobarlo. Si la restauración falla, revisa manualmente ese registro de TEST. Nunca usar contra DEMO o usuarios reales.

## Alcance e interpretación

| Tipo | Qué certifica cuando pasa | Qué NO certifica |
|---|---|---|
| `@source` | Contratos locales sobre código, entornos, datos y versión | Funcionamiento de backend desplegado |
| `@public` | UX del formulario sin autenticación | Crear realmente nuevas cuentas |
| `@auth` | Login contra Supabase TEST, permiso visible, navegación y datos reales | Todas las reglas de negocio o todas las RLS |
| `@dataset` | Datos concretos TEST-S y lectura persistente | Integridad global de la base de datos |
| `@write` | Cambio persistente y reversión del teléfono TEST | Altas/bajas, efectos de correo, rollback atómico |

**Sin ejecutar contra Supabase TEST no hay ningún proceso de negocio validado.** No es correcto interpretar 100% de tests públicos correctos como 100% de la aplicación correcta.

## Backlog de escenarios no automatizados todavía

Aparecen explícitamente como `NO_IMPLEMENTADO` en la matriz: altas/modificaciones/bajas de entidades con limpieza, cambios de tutor, RRMM completo, ciclo de equipaciones y economía, correos/notificaciones/crons, scraper RFFM y PDF, permisos backend a nivel JWT/RLS, actualizaciones entre dos sesiones y datos históricos entre temporadas.

Esas pruebas necesitan una **fixture TEST-S aislada y restaurable**, un oráculo explícito del resultado esperado y verificación de efectos secundarios. No se debe ejecutar RESET del dataset desde esta batería, ni modificar DEMO/producción.

## Seguridad y auditoría

1. `config.js` del repositorio usa DEMO por defecto; los tests **inyectan TEST antes de cargar la página** y verifican `YEBENES_CONFIG` tras la carga.
2. Cualquier petición a proyectos Supabase distintos de TEST se aborta. Las peticiones de actualización no autorizadas se bloquean y se contabilizan como error de prueba; se descarta telemetría de sesión en TEST para no contaminar los resultados.
3. La carpeta `.env`, `test-results/`, `playwright-report/` y `.auth/` está en `.gitignore`. Capturas y trazas pueden reflejar datos del entorno TEST. No compartirlas públicamente.
4. No modifica `develop`, `test`, `main`, las migraciones, el workflow de GitHub ni las Edge Functions.
5. No publica contraseñas, `service_role`, JWT ni tokens por stdout.

## Resultado de la construcción inicial

Los archivos JS han pasado `node --check`. Los 8 controles estáticos de `check:source` han pasado sobre la fuente recibida. **No se han ejecutado pruebas contra Supabase TEST desde este entorno**, porque aquí no hay acceso DNS a Supabase/jsDelivr ni dependencias npm instaladas; además no dispongo de la contraseña TEST-ACCESS. Se entrega una matriz inicial explícita con `NO_EJECUTADO`, sin reportar falsas validaciones.



### PERF-RRMM — R13 R5 (FULL, diagnóstico)

El FULL read-only incorpora `YEB-RRM-01/02`. Requiere `TEST_APP_USER_PASSWORD` como el resto de recorridos autenticados. Valida en un navegador de TEST la equivalencia del listado legado y la ruta optimizada bajo un flag efímero, mide dos cargas de cada ruta y compara detalle/historial. El reporte solo adjunta cantidades, categorías de discrepancia y tiempos, nunca datos identificativos ni tokens. No activa el FAST médico globalmente y no permite escrituras. Las pruebas estáticas se ejecutan también en FAST.

El informe funcional generado en `regression-report/INVENTARIO_FUNCIONAL.md` cruza pruebas existentes y los 37 IDs de backlog, conserva las limitaciones de REL-115 y registra la evidencia nueva sin atribuir certificación E2E a controles estáticos.


### R13 R6: aceptación previa a DEMO
- Contratos Node: `e2e/rrmm-fast-contract.test.cjs`, `e2e/rrmm-fast-paging.test.cjs`, `e2e/rrmm-fast-write-ux.test.cjs`, `scripts/release/rrmm-demo-evidence.test.cjs`.
- FULL TEST solo lectura: `YEB-RRM-01` (paridad + aceleración >3x), `YEB-RRM-02` (coach denegado), `YEB-RRM-03` (modal, pestañas y filtros), `YEB-RRM-04` (histórico completo de detalle, incluidas canceladas). Cada caso es DIAGNÓSTICO hasta que sus resultados se validen en la promoción.
- El paso automático de promoción DEMO consume la evidencia DEL MISMO SHA de DEVELOP y falla cerrado. Persistencia real de RPC de RRMM no certificada; su estado se mantiene diferenciado en inventario.

COACH-PLAYER-01: contrato local `coach-player-contract.test.cjs`, E2E lectura
`YEB-CP-01/02`, E2E persistente `YEB-CP-03/04` con opt-in TEST-S y RESET
previo/posterior, doble confirmación de escritura `E2E_ENABLE_WRITES`/`E2E_WRITE_CONFIRM` y UUID inventariado `YEB_CP_TEST_S_PLAYER_ID`. Sin credenciales o sin autorización, los tests persistentes
se omiten deliberadamente y no deben declararse certificados.
