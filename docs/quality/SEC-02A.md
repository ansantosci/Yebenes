# SEC-02A - File path hardening (observational)

Scope: restrict QUAL-02 and QUAL-03 CLI file paths to their fixed, repository-local inputs and outputs. No change to quality statuses, promotion behavior, GitHub credentials, or runtime permissions.

The allowlist is deliberately exact. Symlink resolution is checked before file access. A rejected output path cannot be written.

Remaining Sonar findings to investigate separately: reproducible npm dependency installation and job-level permissions. The current QUAL-01 installation does not use a package lock, and a safe migration requires a generated, verified lockfile. The promotion workflow has several jobs with distinct privileges; job-scoped permissions require a separate permissions matrix and regression.

Validation: Python syntax, valid path acceptance, path traversal rejection, and smoke against the existing baseline. This is not a Sonar Quality Gate certification.
