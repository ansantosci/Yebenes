# SEC-02B - Reproducible analyzers and job-scoped permissions

- Replaces npm install with npm ci --prefix quality using a verified npm lockfile.
- Removes temporary lockfile-generation steps from QUAL-01.
- Removes duplicate QUAL-02 comparison step.
- Moves orchestrator permissions to individual jobs; reusable workflow calls retain their previous effective permission scope pending a separate least-privilege audit.
- Does not change promotion logic or enable blocking quality gates.
- Remove .github/workflows/sec-02b-generate-lockfile.yml from develop if it still exists.
- Run QUAL-01 on develop, then orchestrator DRY_RUN. Check ESLint 87 baseline, QUAL-02 status, QUAL-03 evidence, actionlint, and npm ci.
- Only after successful checks, consider promotion to TEST and DEMO; Sonar reanalysis on main remains required to verify issue closure.
