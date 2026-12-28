# Farmer-to-World Infrastructure

## Database Strategy
- **Staging / Production target:** PostgreSQL 16 (`infra/docker-compose.yml`).
- **Local dev/test fallback:** SQLite is permitted **only** when `APP_ENV` is `development` or `test` (for example, on machines without a PostgreSQL daemon). Setting `APP_ENV=production` strictly rejects SQLite, weak `JWT_SECRET` values, wildcard/`http://`/localhost `CORS_ORIGINS`, and `DEBUG=true`.

## Local Stack (Docker Compose)
Core stack (PostgreSQL 16 + FastAPI backend):
```bash
cp infra/.env.example infra/.env
# Edit infra/.env and set strong random values for POSTGRES_PASSWORD and JWT_SECRET
docker compose -f infra/docker-compose.yml --env-file infra/.env up --build
```
Full optional stack (adds `redis:7-alpine`, `axllent/mailpit` SMTP test server, and `minio/minio` S3-compatible storage):
```bash
docker compose -f infra/docker-compose.yml --env-file infra/.env --profile full up --build
```
- API: `http://localhost:8000` (`GET /health`, `GET /ready`)
- Mailpit UI (profile `full`): `http://localhost:8025` (SMTP `127.0.0.1:1025`)
- MinIO Console (profile `full`): `http://localhost:9001` (S3 API `127.0.0.1:9000`)

## Backups & Restores
- Backup: `DATABASE_URL=... ./infra/scripts/backup_postgres.sh ./backups`
- Restore: `DATABASE_URL=... CONFIRM_RESTORE=YES_OVERWRITE_TARGET_DB ./infra/scripts/restore_postgres.sh ./backups/<file>.dump`
- For production, store encrypted backups off-host and test restore drills periodically.

## Templates
- `infra/env.staging.example`
- `infra/env.production.example`
