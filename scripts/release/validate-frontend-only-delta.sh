#!/usr/bin/env bash
set -euo pipefail
base="${1:?Destination ref required}"
source="${2:?Source ref required}"

# A frontend release consists of runtime frontend files AND the tests/evidence
# that certify those files. Do not silently drop automated tests from the merge.
# Infrastructure, DB changes, auth fixtures, release scripts and workflows
# ALWAYS require the full promotion path.
allowed_path() {
  case "$1" in
    index.html|app.js|styles.css|config.js|sw.js|version.json|manifest.webmanifest|README.md|assets/*) return 0 ;;
    e2e/tests/*.spec.js|e2e/*.test.cjs|e2e/functional-inventory.json) return 0 ;;
    docs/quality/*.md) return 0 ;;
    *) return 1 ;;
  esac
}

blocked=0
count=0
runtime=0
specs=0
while IFS= read -r -d '' path; do
  count=$((count + 1))
  if ! allowed_path "$path"; then
    printf '::error::FRONTEND_SCOPE: unsafe path %s. Use full promotion for migrations, backend, CI or test harness changes.\n' "$path" >&2
    blocked=1
  fi
  case "$path" in
    index.html|app.js|styles.css|config.js|sw.js|version.json|manifest.webmanifest|assets/*) runtime=$((runtime + 1)) ;;
    e2e/tests/*.spec.js) specs=$((specs + 1)) ;;
  esac
done < <(git diff --no-renames --name-only -z "$base" "$source" --)

if (( blocked != 0 )); then exit 20; fi
# Absence of browser tests is not a reason to bypass functional certification.
# For a hotfix to an existing test, make a small explicit test change as well,
# or use normal promotion, which invokes the comprehensive TEST regression.
if (( runtime > 0 && specs == 0 )); then
  echo '::error::FRONTEND_COVERAGE: runtime frontend changed without any associated Playwright test. Add/modify a read-only spec or choose full promotion.' >&2
  exit 23
fi
printf 'FRONTEND_SCOPE PASS: %d files, %d runtime, %d browser specs (%s -> %s).\n' "$count" "$runtime" "$specs" "$base" "$source"
