# Velocity Operations Runbook

## Updating via Portainer

1. Push commits to GitHub.
2. In Portainer, open the Velocity stack and click **Pull and redeploy** (with image rebuild enabled).
3. On startup, `backend` automatically runs any new `db/migrations/*.sql` files before serving `/health`.
4. `worker` and `nginx` start once `backend` reports healthy.

## Health Check

- Browser: `http://<host-ip>:54310/` should display **Backend & Database: Connected**.
- Direct API check through Nginx: `http://<host-ip>:54310/api/health`.

## Running the Test Suite

```bash
docker compose --profile test run --rm backend_test
docker compose --profile test down -v

---

## Verify Phase 1 Before Moving to Phase 2

Once you commit and push to GitHub (and deploy in Portainer, or run on your Docker host):

1. Check `http://<your-host-ip>:54310` — you should see the Velocity card with the lightning-bolt logo, working **Light/Dark** toggle, and **Backend & Database: Connected** with your `Asia/Kolkata` timezone.
2. Run the isolated test suite inside Docker (optional if you have SSH access to the host):
   ```bash
   docker compose --profile test run --rm backend_test
