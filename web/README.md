# AXIS Web Foundation

Production-ready frontend foundation for AXIS, an AI Chief of Staff SaaS.

This foundation intentionally does not include AI logic, authentication flows,
database schema, or product business logic.

## Stack

- Next.js 15 App Router
- TypeScript
- Tailwind CSS
- shadcn/ui-style local components
- Framer Motion
- Lucide Icons
- Zustand
- React Hook Form + Zod
- Axios
- Supabase client
- Recharts
- next-themes
- ESLint + Prettier

## Folder structure

```txt
web/
  app/
    (app)/
      dashboard/
      settings/
    (auth)/
      login/
    globals.css
    layout.tsx
    not-found.tsx
    page.tsx
  components/
    layout/
      navbar.tsx
      sidebar.tsx
    providers/
      providers.tsx
      theme-provider.tsx
    ui/
      avatar.tsx
      badge.tsx
      button.tsx
      card.tsx
      input.tsx
      loader.tsx
      modal.tsx
      textarea.tsx
      theme-toggle.tsx
      toast.tsx
  features/
    landing/
      landing-page.tsx
  hooks/
  lib/
    api/
      client.ts
    supabase/
      client.ts
    env.ts
    utils.ts
  stores/
    ui-store.ts
  types/
    navigation.ts
```

## Setup

```bash
cd web
npm install
copy .env.example .env.local
```

Fill `.env.local` when real services are ready:

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_GEMINI_API_KEY=
```

## Run

```bash
npm run dev
```

Open `http://localhost:3000`.

## Verify

```bash
npm run typecheck
npm run lint
npm run build
```
