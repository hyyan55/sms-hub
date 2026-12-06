# SMS HUB Deployment Guide

## Architecture Summary

SMS HUB consists of:
- **Frontend**: React + Vite + TypeScript + Tailwind CSS + TanStack Query + React Router
- **Backend**: Node.js + Express + TypeScript + Zod + Helmet + Rate Limiting
- **Database Schema**: PostgreSQL + Prisma (`prisma/schema.prisma`, `prisma/migrations/0001_init/migration.sql`)
- **Runtime Persistence**: Uses atomic disk persistence in `.data/smshub-db.json` when `DATABASE_URL` is unset (ideal for local previews), and connects to PostgreSQL when provisioned in production.

## Deploying to Render

> Note: Free-tier PostgreSQL and free web service availability on Render/Cloudflare may change over time and often sleep or expire after inactivity windows. Verify current provider tier limits before production use.

### 1. Database (PostgreSQL)
1. Provision a PostgreSQL database in Render (or external managed PostgreSQL).
2. Copy the internal/external connection string into `DATABASE_URL`.
3. Apply the schema migration from `prisma/migrations/0001_init/migration.sql` (or `npx prisma migrate deploy` when Prisma CLI is installed in CI).

### 2. Backend Web Service (`sms-hub-api`)
- **Build command**: `npm install && npm run build`
- **Start command**: `npm start`
- **Health check path**: `/api/health`
- **Required environment variables**:
  - `NODE_ENV=production`
  - `PORT=3000`
  - `DATABASE_URL=<postgres connection string>`
  - `SESSION_SECRET=<random 32+ char hex secret>`
  - `CLIENT_URL=<your frontend origin, e.g. https://smshub.pages.dev>`
  - `ADMIN_USERNAME=<initial admin username>`
  - `ADMIN_PASSWORD_HASH=<scrypt salt:hash generated locally>`

To generate `ADMIN_PASSWORD_HASH`:
```bash
node -e "const c=require('crypto');const s=c.randomBytes(16).toString('hex');console.log(s+':'+c.scryptSync('REPLACE_WITH_STRONG_PASSWORD',s,64).toString('hex'))"
```
If `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH` are omitted on first launch, visit `/admin` immediately after deploying to complete the one-time First-Run Administrator setup form.

### 3. Static Frontend (`sms-hub-static` / Cloudflare Pages)
- **Build command**: `npm install && npm run build`
- **Publish directory**: `dist`
- Configure SPA fallback routing (`/* -> /index.html`) and proxy `/api/*` requests to the backend service URL.
