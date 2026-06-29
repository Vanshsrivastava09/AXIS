# AXIS - AI Chief of Staff

AXIS is a full-stack productivity system built from the product requirements document. The legacy Streamlit prototype remains in the repository for reference; the production application lives in `web/` and `backend/`.

## Included product capabilities

- Commitment intake with outcomes, estimates, blockers, dependencies, and generated first actions
- Dependency-aware priority scoring, mission briefings, conflict detection, focus-session tracking, drift replans, and weekly insights
- PostgreSQL data model, Redis-ready infrastructure, typed FastAPI contract, CORS boundary, Docker development stack, and a responsive Next.js command center

## Start locally

1. Copy `.env.example` to `.env` and replace the development secrets.
2. Run `docker compose up --build`.
3. Open `http://localhost:3000`; API docs are at `http://localhost:8000/docs`.

## Before deploying

Configure a managed PostgreSQL database, Redis, an identity provider (the PRD names Supabase Auth), Google OAuth, SendGrid/FCM, Stripe, and an LLM provider. Rotate `JWT_SECRET`, restrict `cors_origins`, run Alembic migrations instead of `create_all`, add Sentry/Datadog, and store all provider credentials in a secrets manager.
