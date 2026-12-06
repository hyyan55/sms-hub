# SMS HUB — Public SMS Inbox Platform

SMS HUB is a full-stack public SMS inbox directory built with React, TypeScript, Express, Tailwind CSS, TanStack Query, and PostgreSQL/Prisma schemas. It enables visitors to browse publicly accessible phone numbers by country, inspect live incoming SMS messages from authorized public providers, copy extracted OTP verification codes, and report sensitive messages for removal.

## Zero-Config Demo Mode & Provider Compliance

- **Demo Mode (Enabled by Default)**: Starts immediately without requiring `DATABASE_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`, or any external API keys. Displays clearly labeled `DEMO` countries, fictional documentation phone numbers (`+1 555-01xx`, `+44 7700 900xxx`, etc.), and sample OTP messages, plus a passwordless Demo Admin sandbox at `/admin`.
- **OnlineSim (`https://onlinesim.io`)**: Disabled by default while running in Demo Mode. Can be enabled anytime in `/admin` → Providers (or via `ONLINESIM_ENABLED=true`) to fetch the official unauthenticated `GET https://onlinesim.io/api/getFreeList` feed.
- **SMSRiver (`https://smsriver.com`)**: Automatically disabled (`unavailable`) because SMSRiver does not publish an official unauthenticated public API for third-party redistribution.

## Local Installation

```bash
npm install
npm run dev
```

No `.env` file or secret configuration is required to run locally or in preview. All variables in `.env.example` are optional.

The server starts on `http://localhost:3000` with Express API routes (`/api/*`), SEO routes (`/robots.txt`, `/sitemap.xml`), and Vite frontend serving.

## Scripts

- `npm run dev` — Start Express + Vite dev server on port 3000
- `npm run build` — Build production frontend bundle to `dist/`
- `npm start` — Run production Express server
- `npm run lint` — TypeScript typecheck (`tsc --noEmit`)
- `npm test` — Run unit, provider, database, and API security tests (`vitest run`)

## Project Structure

- `src/` — React + TypeScript frontend (`pages/`, `pages/admin/`, `components/`, `hooks/`, `services/`, `layouts/`, `types/`, `utils/`)
- `server/src/` — Express REST API (`controllers/`, `routes/`, `middleware/`, `providers/`, `services/`, `jobs/`, `database/`, `utils/`, `types/`)
- `prisma/` — PostgreSQL `schema.prisma` and initial SQL migration
- `tests/` — Vitest & Supertest verification suite
- `docs/` — Deployment instructions (`DEPLOYMENT.md`)
- `render.yaml` — Render Web Service, Static Site, and PostgreSQL blueprint

## Security Controls

- **Admin Initialization**: Supports `ADMIN_USERNAME` / `ADMIN_PASSWORD_HASH` via environment variables or a one-time First-Run Admin setup form at `/admin` that permanently locks after claiming.
- **Password & Session Security**: `crypto.scrypt` salted password hashing, HMAC-SHA256 signed `HttpOnly` session cookies, CSRF origin/header verification, Helmet headers, CORS allowlisting, Zod input validation, and rate limiting.
