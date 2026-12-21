#### `docs/CHANGELOG.md`

```markdown
# Changelog

## Phase 1 — Foundation (2026-12-21)

- Added Docker Compose stack (`db`, `backend`, `worker`, `nginx`) exposing only port `54310` plus isolated `test` profile.
- Added numbered SQL migrations (`001`–`008`) with UUID primary keys, `NUMERIC(18,4)` values, ownership/range triggers, and partial unique daily auto-backup index.
- Added `migrate.py` startup runner with Postgres advisory locking.
- Added fail-fast `.env` validation (`config.py`), request-ID middleware, plain-language global error handler, `log_service`, first-admin bootstrap, and `/health` + `/api/health` endpoints.
- Added `worker.py` loop with `safe_run`, `prune_logs` job, and `daily_backup` stub.
- Added React + Vite frontend foundation with Velocity SVG logo, build-time PNG/ICO favicon generation, light/dark theme tokens, and shared Axios client.
- Added pytest harness with `_test` database guard and Phase 1 smoke tests.
