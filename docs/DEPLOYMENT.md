# SMS HUB Deployment Guide

## Current architecture

- React + Vite + TypeScript frontend.
- Node.js + Express + TypeScript API.
- Local JSON persistence at `.data/smshub-db.json`.
- Demo fixtures are enabled by default and are clearly marked as demo data.
- PostgreSQL/Prisma schema files are retained for a future database migration; the current runtime repository does **not** connect to PostgreSQL.

## Deploy to Render

The repository's `render.yaml` creates one Node web service. The same service serves both the built frontend and `/api/*`, avoiding cross-origin API configuration.

1. Push the repository to GitHub.
2. In Render, choose **New → Blueprint** and select this repository.
3. Deploy the blueprint. No API keys, database URL, admin password, or manually generated secrets are required to boot.
4. Open the generated `onrender.com` URL. The public site and API are served from the same origin.
5. Open `/admin` and complete the one-time administrator setup. Use a strong password and store it safely. Production never grants anonymous demo-admin access.

## Important operational limits

- The app uses local JSON file persistence today. Render's free web service filesystem is ephemeral; data and the first administrator may be lost on a rebuild, restart, or instance replacement. Do not use this storage mode for production user data.
- To retain data reliably, a persistent storage service/database must be implemented and provisioned before public production use. The existing Prisma schema is not wired into the current repository class.
- Render free services may sleep and free-tier terms can change.
- OnlineSim is disabled by default. Enable it only after confirming its current API terms permit your intended display and redistribution. The upstream feed may change or become unavailable.
- SMSRiver remains disabled because this project has no verified official public API permission for third-party redistribution.
- Demo numbers and messages are fictional examples, not working phone numbers or real SMS inboxes.

## Optional environment variables

The app boots without environment variables. Optional values are documented in `.env.example`. Do not place secrets in frontend variables or commit a real `.env` file.

## Continuous integration

GitHub Actions runs the TypeScript check, test suite, and frontend production build on pushes to `main` and pull requests targeting `main`.
