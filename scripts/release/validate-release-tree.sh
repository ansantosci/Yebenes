#!/usr/bin/env bash
set -euo pipefail
# A merge commit changes SHA but not the application tree. Always compare
# exact content before trusting the TEST certification for a DEMO promotion.
source="${1:-origin/develop}"
test_ref="${2:-origin/test}"
a="$(git rev-parse "${source}^{tree}")"
b="$(git rev-parse "${test_ref}^{tree}")"
if [[ "$a" != "$b" ]]; then
  echo "::error::RELEASE_TREE_MISMATCH: ${source} ($a) differs from ${test_ref} ($b). Promote DEVELOP -> TEST first." >&2
  exit 40
fi
echo "RELEASE_TREE PASS: $a"
