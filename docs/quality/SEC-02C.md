# SEC-02C — actionlint reproducible

Se sustituye `go install ...@v1.7.7` por descarga de la distribución oficial Linux amd64 v1.7.7, verificada contra el fichero SHA-256 publicado en la misma release. Se conserva el binario en `$(go env GOPATH)/bin/actionlint` para no alterar consumidores ni informes.

## Alcance y limitaciones

- El checksum y el archivo proceden de la misma release. Esto detecta errores de integridad pero **no constituye una raíz de confianza independiente** ni equivale a fijar el digest SHA-256 en el repositorio.
- Si falla la descarga o el checksum, la instalación falla y no se debe interpretar el job verde informativo como aprobación de calidad.
- El paso permanece `continue-on-error` y QUAL-03 es informativo.
- No cambia frontend, backend, permisos, promoción ni reglas de análisis.

## Verificación posterior

Ejecutar QUAL-01 en develop, revisar la versión actionlint 1.7.7 y el artifact, ejecutar DRY_RUN y validar QUAL-03. Promocionar solo tras revisión. Sonar en main debe verificar el issue S8545.
