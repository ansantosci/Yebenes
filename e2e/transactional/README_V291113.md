# V291.113 - RPC115 SQL rollback (TEST only)

Manual workflow input `v113_sql_rollback` defaults to false. With false, no write test runs. With true, a TEST-admin PostgreSQL connection opens one transaction, selects a TEST-S inscription and an active `players.manage` role, simulates `auth.uid` using a local session claim, calls the real deployed RPC115 v2, checks CAS, assignment, idempotency and audit, rolls back and verifies revision/idempotency outside the transaction. Reports to `V113_RPC115_ROLLBACK.json` without identities or secrets.

This is **not** HTTP authentication/JWT certification; SQL session claims are simulated. The script refuses obvious external-effect triggers, but that is not a formal proof of absence of all external side effects. Enable only in isolated TEST after reviewing the deployed triggers and the fixture dataset. A failed gate does not imply a backend regression. No DEMO changes or backend migrations.

No assertions yet for economics, stale CAS, denied role, or majority-age maintenance; keep these pending. A rollback is not evidence that independently dispatched external calls were undone.
