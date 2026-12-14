#!/usr/bin/env bash
set -euo pipefail
base="${1:?Destination ref required}"
source="${2:?Source ref required}"

# Deliberately strict: this is a branch promotion, NOT a selective file copy.
# Reject any pending SQL, Edge, workflow, infra, test or general repository change.
# To deploy those changes, use the normal full promotion.
allowed_path() {
  case "$1" in
    index.html|app.js|styles.css|sw.js|version.json|manifest.webmanifest|README.md|assets/*) return 0 ;;
    *) return 1 ;;
  esac
}

blocked=0
count=0
while IFS= read -r -d '' path; do
  count=$((count + 1))
  if ! allowed_path "$path"; then
    printf '::error::Frontend-only promotion blocked: %s is outside the frontend allowlist.\n' "$path" >&2
    blocked=1
  fi
done < <(git diff --no-renames --name-only -z "$base" "$source" --)

if (( blocked != 0 )); then
  echo 'Use DEVELOP_TO_TEST / TEST_TO_DEMO (full) for backend, workflows, infra or other non-frontend changes.' >&2
  exit 20
fi
printf 'Frontend-only scope PASS: %d changed files (%s -> %s).\n' "$count" "$base" "$source"
