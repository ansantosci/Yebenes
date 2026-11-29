# SEC-03 — Generación temporal de candidato de dependencias

Este parche solo sustituye `.github/workflows/code-quality.yml` en `develop`.

1. Publicar el cambio en `develop`.
2. En Actions, ejecutar manualmente `QUAL-01 - Code Quality (informative)` sobre `develop`.
3. Descargar el artifact `sec-03-dependency-candidate` y compartirlo para auditoría.
4. No promocionar a TEST/DEMO ni sustituir el lockfile oficial con el candidato sin revisión.

El paso genera un candidato en un directorio temporal, ejecuta `npm audit fix --package-lock-only` **sin `--force`**, verifica `npm ci` y exporta `npm audit` y `npm ls`. El código de salida de `npm audit` puede ser distinto de cero si quedan vulnerabilidades. Los resultados no implican que estén resueltas todas las CVE.

No modifica `quality/package.json` ni `quality/package-lock.json` del repositorio. El paso se ejecuta únicamente con `workflow_dispatch`, no en cada push. Debe retirarse del workflow antes de la promoción definitiva.
