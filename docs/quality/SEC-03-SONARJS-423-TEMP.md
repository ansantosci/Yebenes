# SEC-03 — Prueba final de SonarJS 4.2.3 (temporal)

## Objetivo
Probar la version 4.2.3 de eslint-plugin-sonarjs sin modificar el package.json ni el package-lock.json oficiales. La prueba se ejecuta sobre una copia de las dependencias y no promociona codigo.

## Aplicacion
Sustituir solo `.github/workflows/code-quality.yml` en `develop` por el archivo de este paquete y agregar este documento. El workflow QUAL-01 ya registrado se ejecuta manualmente (`workflow_dispatch`) en develop.

## Evidencia
Descargar el artifact `sec-03-sonarjs-423-candidate`. Contiene el package-lock candidato, npm audit, npm ls, logs y el resultado del analizador cognitivo. El status `candidate_installable` NO equivale a ausencia de vulnerabilidades ni a funcionamiento cognitivo. Revisar `audit_clean`, `cognitive_success` y los archivos de diagnostico.

## Limitaciones
No hay ejecucion npm real en el entorno de preparacion; la compatibilidad y las vulnerabilidades quedan pendientes de GitHub Actions. No promover a TEST o DEMO. Despues de revisar el artifact, retirar este paso temporal antes de la release consolidada.
