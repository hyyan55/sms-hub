# SMS HUB — Public SMS Inbox Platform

SMS HUB is a React + TypeScript frontend with a Node.js + Express API for browsing public SMS inbox listings from providers whose terms permit access and redistribution.

## Start locally

```bash
npm install
npm run dev
```

No `.env` file, API key, database URL, or secret is required for the local Demo Mode. Open the local URL printed by Vite/Express (default port 3000).

## Demo Mode

- Demo Mode is enabled by default.
- Demo numbers and messages are fictional fixtures and are visibly labeled as DEMO.
- In local development only, the admin area offers a passwordless sandbox for trying the interface.
- In production, anonymous admin access is disabled. The first administrator must be created through the one-time setup flow at `/admin`.

## Providers

- **OnlineSim**: integration adapter for its public feed is present, but disabled by default. Enable only after independently confirming that the provider's current terms permit your intended use and redistribution.
- **SMSRiver**: disabled. No verified official unauthenticated public API permission is implemented; the project does not scrape its website.

A provider integration being present does not guarantee that the upstream service is online, that numbers are available, or that messages may legally be republished.

## Deployment

The Render Blueprint in `render.yaml` deploys one Node web service that serves both the frontend and API from the same origin. No manually entered environment variables are required to start.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for deployment steps and important storage limitations.

## Important limitations

- The current runtime persistence is an atomic local JSON file at `.data/smshub-db.json`.
- The Prisma/PostgreSQL schema is present but is not connected to the runtime repository yet.
- Render free service storage is ephemeral. Data and administrator accounts can be lost on restarts or redeploys. A persistent database adapter is required before relying on this for real users.
- Never publish private OTP messages or numbers without the provider's permission and a lawful basis. Public inboxes are not private and may expose verification codes.

## Scripts

- `npm run dev` — local development server
- `npm run build` — build frontend assets
- `npm start` — production server
- `npm run lint` — TypeScript check
- `npm test` — Vitest suite
