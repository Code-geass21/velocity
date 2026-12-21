# Velocity

Local, self-hosted web app for tracking progress on practices and habits with custom parameters, milestone baselines, charts, and daily automatic backups.

## Stack

- **Frontend:** React + Vite (served by Nginx on port `54310`)
- **Backend:** FastAPI + SQLAlchemy + psycopg (internal port `8000`)
- **Worker:** Daily automatic backup check and log pruning
- **Database:** Postgres 16 (internal only, schema managed via `db/migrations/*.sql`)

## Deployment (Portainer)

1. Ensure the host backup folder (e.g., `/srv/velocity/backups`) exists on the Docker host.
2. Create a Portainer stack pointing to this repository's `docker-compose.yml`.
3. Add all variables from `.env.example` into Portainer's stack environment variables.
4. Deploy (or **Pull and redeploy** after pushing new commits).

## Running Tests

Tests run strictly inside Docker against an ephemeral `_test` database:

```bash
docker compose --profile test run --rm backend_test
docker compose --profile test down -v
