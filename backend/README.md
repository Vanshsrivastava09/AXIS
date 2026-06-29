# AXIS Backend (FastAPI)

This folder contains the FastAPI backend for AXIS with production-ready structure, JWT middleware, Supabase JWKS verification, and Docker support.

Quick start (development):

```bash
# from repo root
cd backend
# build image
docker build -t axis-backend .
# run with local sqlite (default) or compose with Postgres
docker run -p 8000:8000 axis-backend
```

Run with Postgres using docker-compose:

```bash
cd backend
docker compose up -d
# then run migrations (if using alembic)
```

Alembic (migrations)

```bash
# initialize environment (already provided in this repo)
cd backend
alembic upgrade head

# create a new revision after model changes
alembic revision --autogenerate -m "describe change"
alembic upgrade head
```

Environment variables (.env):

- `DATABASE_URL` or `database_url` in `app/config.py` (e.g. postgres://...)
- `SUPABASE_JWKS_URL` — URL to Supabase JWKS (e.g. https://<project>.supabase.co/auth/v1/.well-known/jwks.json)
- `SUPABASE_AUDIENCE` — expected JWT audience
- `CORS_ORIGINS` — comma-separated origins

Notes:
- The backend includes a small JWT verifier for Supabase tokens via JWKS. Configure `supabase_jwks_url` in `.env` for production.
- This project uses Alembic for migrations (see `requirements.txt`).
