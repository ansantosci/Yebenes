# R13 R6 - cierre de YEB-RRM-04 tras FULL #176

La ejecución #176 mostró `YEB-RRM-04` con `compared=0` frente al mínimo 3. La prueba construía `baseline` a partir de `remoteClubPlayers` después de entrar en la ruta FAST, sin ejecutar una lectura LEGACY en esa prueba. Playwright aísla los tests; no se puede asumir que `YEB-RRM-01` haya precargado ese estado.

Corrección: `YEB-RRM-04` realiza primero una lectura LEGACY completa y construye su referencia; después activa FAST y contrasta hasta cinco perfiles, incluidos historiales de citas y cancelaciones cuando existan. Un baseline vacío se informa como `NO_LEGACY_BASELINE`, no como un éxito. Se mantienen los requisitos de `compared >= 3`, igualdad de IDs y citas canceladas.

No hay cambios en app.js, backend, RLS, migraciones, datos o DEMO. La solicitud FULL cambia de identificador para exigir nueva ejecución de TEST. La prueba estática adicional verifica el orden de inicialización. La corrección responde a una dependencia de estado en el test, no demuestra por sí misma la equivalencia clínica en TEST.

Verificaciones locales: 92/92 Node PASS, guardrails PASS, PERF-01A FAST default PASS y sintaxis JS PASS. Pendiente: ejecución autenticada de los cuatro casos RRMM en FULL y veredicto del workflow principal antes de cualquier promoción a DEMO.
