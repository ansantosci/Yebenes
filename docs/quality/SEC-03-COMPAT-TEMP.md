# SEC-03 — Compatibility candidate (temporary)

This change modifies only the existing QUAL-01 workflow on develop.
Run manually using workflow_dispatch. It creates a candidate with eslint-plugin-sonarjs 3.0.7, installs with npm ci, runs npm audit and npm ls, and attempts the cognitive analysis.

The candidate is isolated under sec03-compat. It does not modify quality/package.json, quality/package-lock.json, the application, deployments, or the baseline. A failed analyzer is recorded in status.json and stderr; a green workflow is not a pass for the candidate.

Download sec-03-compatibility-candidate and inspect status.json, audit.json, cognitive-stderr.txt, and package-lock.json. Do not promote this temporary change to TEST or DEMO. Remove this temporary step when preparing the consolidated SEC-03 release.
