# Supabase Migrations for AXIS

This folder contains SQL migrations and seed data to set up the production PostgreSQL schema used by AXIS.

Running migrations (local Supabase CLI):

```bash
# install supabase CLI (if not installed)
# https://supabase.com/docs/guides/cli

# login and link project
supabase login
supabase link --project-ref <your-project-ref>

# apply migrations
supabase db push --project-ref <your-project-ref>
```

Seeding data (use the service_role key or run from the Supabase SQL editor as an admin):

```bash
# run seed SQL via psql or supabase SQL editor
psql <connection-string> -f supabase/seed/seed.sql
```

Notes:
- RLS policies expect typical Supabase JWT claims; run seeds with elevated privileges.
- Review and adapt the schema to your product needs before running in production.
