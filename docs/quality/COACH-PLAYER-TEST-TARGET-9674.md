# COACH-PLAYER R13 R7 — local TEST target correction (96.6.74)

The local Playwright server serves `/`, whereas the published route bootstrap maps `/` to DEMO. The TEST init-script is now preserved **only** on localhost/127.0.0.1 when explicitly set to `test`. Published paths retain their existing routing. Supabase origin allowlisting remains unchanged.

The reusable transaction workflow runs target tests **before RESET** and verifies exactly two CP-03/04 tests are discovered before writing. Both persistent browser tests assert the resolved TEST URL before any RPC mutation. All other authorization and RESET gates remain in place.

Base: HEAD `f0b6869` (latest known). The package is a delta and must be applied only after checking HEAD and a clean tree. No SQL migrations or functional backend changes. Remote certification pending.
