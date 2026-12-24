# TEST-S transactional certification v1 (reusable gate)

## Scope
Manual workflow `03 - Certify TEST-S transactions (isolated)`; currently allowlisted suite `coach_player` only. Does not change the frontend, migration, backend or application configuration. **Do not run TEST -> DEMO on this evidence alone**: the exact-commit FULL promotion gate is independent.

## Mandatory sequence
1. User explicitly invokes this workflow **from branch develop** with suite `coach_player` and confirmation `CERTIFY_COACH_PLAYER_TEST_S`. Reusable `scripts/certification/test-s-gate.cjs` rejects any other suite, target, confirmation or invalid commit.
2. Before any writes, verify migration 117 RPC grants/RLS against TEST via read-only SQL. Require configured TEST database secret.
3. Existing `supabase-test-dataset-manage.yml` performs RESET COMPLETO; if it fails, do **not** execute mutations.
4. From PostgreSQL TEST select exactly one registered TEST-S player linked to TEST-ACCESS coach and an active assignment (`scripts/certification/coach-player-fixture.sql`). Refuse missing/non-UUID. Playwright authenticates as coach, verifies TEST origin, and network guard allows only CP-03/04 writes for that UUID.
5. Run exactly `YEB-CP-03` and `YEB-CP-04` on desktop: persistent note with server author/date, two successive position changes and closed interval, invalid change rejected, unchanged state. `assert-playwright-results.cjs` requires **two executed PASS cases**; skipped tests are not successes.
6. Existing RESET COMPLETO runs as a separate `always()` job whenever the first reset was successful, even if CP tests fail. Check no notes or positions survive for any registered TEST-S player. Verification and both resets are required for verdict `CERTIFIED`.

## Safety limits and interruption recovery
- GitHub Actions cancellation, runner termination or infrastructure outages can prevent cleanup jobs from starting. Therefore **do not claim a guaranteed finally on cancellation**. If the run is cancelled or `reset_after` / `verify` fail, run `02 - Manage synthetic data` with environment=TEST, action=RESET, test_scenario=COMPLETO; then inspect the cleanup contract before any repeat.
- Database connection is the existing trusted `SUPABASE_TEST_DB_URL` secret, managed as in the current RESET workflow. Never paste credentials in logs or local commands. Frontend Playwright independently blocks non-TEST Supabase.
- No real player is eligible: SQL selects only `private.test_dataset_entities` with `dataset_id='TEST-S'` and `table_name='jugadores'`. Backend is the final authorization authority.
- Evidence includes Playwright report and job results; no full player identities or notes should be uploaded. Due to Playwright artifacts potentially containing screenshots in case of failure, restrict access to CI artifacts as for existing TEST workflows.
- The current `CP-02` checks an invalid UUID; a separate negative access check using a registered player assigned to another coach remains pending. Do not claim that broader authorization scenario is certified.
- The active TEST season and coach assignment must be valid at run time. If the team selection/UI does not match the SQL candidate, the test fails closed; revise fixture selection with evidence, not by bypassing ownership checks.

## Extending to the next feature
Reuse the generic request contract, isolated workflow sequence, TEST-S ownership registry, explicit write allowlist, two-RESET lifecycle, residue verifier and evidence gate. For each new suite: add a **deliberately reviewed** allowlist entry and confirmation, fixture SQL tied to owned rows, Playwright write guard with exact RPC+entity binding, business-effect assertions, cleanup/residue SQL and tests rejecting skip/failure. Do not add a generic arbitrary SQL or RPC execution input.

## Current provenance
This delivery is based on git archive SHA `22c0ea7d098a4e394ffecb9f8b0cd8384ae697cd` (FULL #182). Tests of reusable guard and browser-result validator run locally. Real PostgreSQL, RESET and persistent browser execution: **NOT RUN** until manual workflow. Frontend remains **96.6.73**.
