# V291.115 R1 - PostgreSQL UUID fixture validation

The V115 preflight failed before authentication with `INVALID_FIXTURE`. PostgreSQL `uuid` accepts canonical UUID values irrespective of RFC version and variant bits; the V115 client regex was narrower than the database type. This patch accepts canonical UUID strings and retains strict field-level checks. Each failing field now has its own error code (`INVALID_FIXTURE_INSCRIPCION_ID`, `INVALID_FIXTURE_NEW_TEAM`, `INVALID_FIXTURE_CLUB_ROLE_ID`, `INVALID_FIXTURE_COACH_ROLE_ID`). No backend, workflow, credentials, or write policy changes.

This is a plausible cause, not proof of the specific failed value: the screenshot does not expose it. The next run will either advance to authentication or identify the exact field without exporting identifiers. Run with persistent writes disabled first.
