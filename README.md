# RupeeLedger — Personal Expense Tracker

RupeeLedger is a full-stack personal INR expense tracker built from the Expense Tracker Software Requirements Specification (SRS v1.0). It replaces the temporary in-memory list baseline described in Appendix A (`Unlox_minor.project_6.ipynb`) with persistent PostgreSQL storage, private authenticated user accounts, fixed-precision decimal math, interactive reports, and filtered CSV exports.

> **Architecture Note:** This application runs on **React + Vite + TypeScript + Express + PostgreSQL (Drizzle ORM)** with **Firebase Authentication** rather than Python/Flask, preserving every functional, data-integrity, and security requirement from the SRS. The original `Unlox_minor.project_6.ipynb` file was not attached in the workspace; all Appendix A baseline routes, categories, fields, and validation rules are implemented in full.

## Live Deployment

- **Production URL (Vercel):** [https://rupee-leadger.vercel.app/](https://rupee-leadger.vercel.app/)
- **Runtime:** Node.js `22.x` with static Vite frontend (`dist/`) and bundled Express ESM serverless handler (`api/index.js`)

## Key Features

- **Private User Accounts (FR-01 to FR-03):** Google sign-in via Firebase Auth with cryptographic RS256 ID token verification on every protected `/api/*` route using Node's built-in `node:crypto` against Google's X.509 public certificates. Every query, edit, delete, report, and CSV export is strictly scoped to the authenticated user's record ID.
- **Dashboard (FR-04, FR-11):** Summary KPIs (total spending, expense count, average entry, top category), optional monthly spending goal progress bar, 6-month trend bar chart with accessible screen-reader summary table, category breakdown, and recent transactions.
- **Full Expense CRUD & Validation (FR-05 to FR-12):** Add, edit, view, and delete expenses with title (1–50 chars), positive INR amount (`0.01` to `10,000,000.00`, max 2 decimals), category, date (`YYYY-MM-DD`), and optional notes. Validation runs on both client and server.
- **Exact Money Math:** Stored in PostgreSQL as `NUMERIC(12, 2)` with database check constraints (`amount > 0 AND amount <= 10000000.00`). All aggregations use integer paise (`BigInt`) arithmetic to prevent floating-point rounding drift.
- **Search, Filter, Sort & Pagination (FR-08):** Filter by category and date range, search title/notes/category, sort by date, amount, or title, and browse paginated tables on desktop or readable cards on mobile.
- **Default & Custom Categories:** Default categories seeded idempotently as `Food`, `Travel`, `Shopping`, `Bills`, `Education`, and `Other`. Missing tables are bootstrapped automatically on PostgreSQL error `42P01` with concurrent cold-start deduplication. Users can create and remove unused custom categories from Account settings.
- **Confirmation Safeguards (FR-10, FR-13):** Accessible confirmation dialogs protect expense deletion, Clear All (scoped strictly to the current user), custom category removal, and permanent account deletion.
- **Filtered CSV Export (FR-16):** Downloads filtered expenses as RFC-safe CSV with spreadsheet formula-injection neutralization.
- **Isolated Demo Workspace:** Visitors can explore all screens using deterministic in-memory sample data (`Demo Workspace`), completely isolated from real user accounts in PostgreSQL.
- **About & Help Page (FR-14):** Describes core capabilities, default categories, quick-start guidance, and privacy boundaries (no bank linking, no payment processing, no financial advice).

## Folder Structure

```text
/
├── server.ts                  # Local/production Node server mounting Express app & Vite middleware
├── api/
│   └── index.js               # Pre-bundled pure-ESM Vercel serverless entry (built via npm run build:api)
├── vercel.json                # Vercel build config, /api/* & /health rewrites, SPA fallback
├── index.html                 # HTML entry, metadata, Google Fonts
├── package.json               # Scripts (dev, build, build:api, start, lint, test) & Node 22 engine
├── .env.example               # Placeholder environment variables (no secrets)
├── firebase-applet-config.json# Public Firebase web config
└── src/
    ├── App.tsx                # Application shell, routing, auth state, dialogs
    ├── index.css              # Tailwind v4 design tokens and base typography
    ├── main.tsx               # React root entry
    ├── assets/images/         # Generated editorial photography
    ├── server/
    │   ├── app.ts             # Shared Express app factory, /health, all /api/* routes, security headers
    │   └── vercel.ts          # Serverless entry wrapper bundled into api/index.js
    ├── db/
    │   ├── schema.ts          # Drizzle PostgreSQL tables, indexes, constraints
    │   ├── drizzle.config.ts  # Drizzle Kit migration config (Unix socket & remote SSL)
    │   ├── index.ts           # Lazy pg.Pool connection using SQL_* env vars
    │   └── repository.ts      # Parameterized Drizzle CRUD, ownership checks, 42P01 auto-bootstrap
    ├── middleware/
    │   └── auth.ts            # Bearer token authentication middleware
    ├── lib/
    │   ├── types.ts           # Shared TypeScript models & default categories
    │   ├── money.ts           # Exact BigInt paise arithmetic & INR formatting
    │   ├── validation.ts      # Shared client/server validation rules (FR-06, FR-12)
    │   ├── analytics.ts       # Filtering, sorting, pagination, summaries, CSV export
    │   ├── demoData.ts        # Isolated in-memory demo dataset
    │   ├── firebase.ts        # Client Firebase Auth helper & authFetch wrapper
    │   ├── firebase-admin.ts  # Zero-dependency RS256 Firebase ID token verifier (node:crypto)
    │   └── ledger.test.ts     # Automated unit tests (node:test via tsx)
    └── components/
        ├── LandingView.tsx    # Public overview page
        ├── AboutView.tsx      # About & help page (standalone or in-app)
        ├── DashboardView.tsx  # Summary KPIs, charts, category breakdown
        ├── ExpensesView.tsx   # Filterable desktop table & mobile card ledger
        ├── ExpenseFormView.tsx# Add/edit expense form with inline validation
        ├── ReportsView.tsx    # Category donut, monthly bar chart, numeric tables
        ├── AccountView.tsx    # Budget goal, custom categories, exports, deletion
        └── ConfirmDialog.tsx  # Accessible confirmation modal
```

## API Endpoints

All `/api/*` endpoints require `Authorization: Bearer <Firebase ID Token>`.

| Method & Route | Purpose |
| --- | --- |
| `GET /health` | Public readiness check (returns `{ "status": "ok" }`, no internal details) |
| `GET /api/me` | Upsert & return current user profile |
| `PATCH /api/me/budget` | Update optional monthly INR spending goal |
| `DELETE /api/me` | Permanently delete account & cascade expenses (`{ confirm: true }`) |
| `GET /api/categories` | List default + user custom categories with usage counts |
| `POST /api/categories` | Create a custom category |
| `DELETE /api/categories/:id` | Delete an unused custom category |
| `GET /api/expenses` | List filtered/sorted expenses for current user |
| `GET /api/expenses/export` | Download filtered expenses as CSV |
| `GET /api/expenses/:id` | Fetch a single owned expense |
| `POST /api/expenses` | Validate & create an expense |
| `PUT /api/expenses/:id` | Validate & update an owned expense |
| `DELETE /api/expenses/:id` | Delete an owned expense |
| `DELETE /api/expenses` | Clear all expenses for current user (`{ confirm: true }`) |
| `GET /api/dashboard` | Compute KPI totals, category & monthly summaries |
| `GET /api/reports/category-summary` | Period-scoped category & monthly totals |

## Environment Variables

Copy `.env.example` to `.env` for local development (never commit real secrets):

- `SQL_HOST` — PostgreSQL host (e.g., Neon hostname) or Cloud SQL Unix socket directory (paths starting with `/`)
- `SQL_PORT` — Optional TCP port for non-socket connections (defaults to `5432`)
- `SQL_USER` — Runtime database user
- `SQL_PASSWORD` — Runtime database password
- `SQL_DB_NAME` — PostgreSQL database name
- `SQL_SSL` — Optional; defaults to SSL enabled for remote TCP hosts (set to `false` only for local non-TLS Postgres)
- `SQL_SSL_REJECT_UNAUTHORIZED` — Optional; defaults to `true`
- `SQL_ADMIN_USER` / `SQL_ADMIN_PASSWORD` — Admin credentials for schema migrations (dev only)
- `NODE_ENV` — `development` or `production`
- `PORT` — Server port (defaults to `3000`)

## Running Locally & Testing

```bash
# Install dependencies
npm install

# Run unit tests (money math, validation, filtering, summaries, CSV safety, token verification)
npm test

# Type-check with TypeScript
npm run lint

# Push PostgreSQL schema via Drizzle Kit
npx drizzle-kit push --config=src/db/drizzle.config.ts

# Start development server on http://localhost:3000
npm run dev

# Build frontend & Vercel serverless API bundle
npm run build
npm run build:api

# Start production Node server
NODE_ENV=production npm start
```

## Deploying to Vercel

1. Ensure the `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` (and optional `SQL_PORT`) environment variables are configured in your Vercel project settings pointing to your remote PostgreSQL instance (e.g., Neon).
2. Add your production domain (e.g., `rupee-leadger.vercel.app`) to **Firebase Console → Authentication → Settings → Authorized domains** for the project matching `firebase-applet-config.json`.
3. Whenever server code or `firebase-applet-config.json` changes, run `npm run build:api` and commit the updated `api/index.js` before pushing so Vercel serves the latest bundled ESM handler without runtime TypeScript or ESM-interop failures.
4. `vercel.json` routes `/api/(.*)` and `/health` to `/api/index.js` and falls back all client routes to `/index.html`.
5. If connecting to a fresh empty PostgreSQL database, the backend creates missing tables automatically on the first `42P01` error and seeds the 6 default categories idempotently.

## Verification Status

- **Automated unit tests (`npm test`):** Passing (exact paise math, INR formatting, validation rules, filter/sort/paginate, summaries, CSV formula-injection neutralization, RS256 Firebase ID token verification).
- **Type check & builds (`npm run lint`, `npm run build`, `npm run build:api`):** Passing cleanly.
- **Live deployment smoke & E2E checks (`https://rupee-leadger.vercel.app/`):** Verified `/health` (`200`), unauthenticated & invalid-token rejection (`401`), unknown API route (`404`), Landing, About, Demo Workspace CRUD & validation, filters/sort/pagination, Reports charts, CSV export download, Account budget/category controls, Clear All confirmation, and responsive `390×844` mobile layout with zero console errors.
- **Manual check recommended:** Sign in with Google on the live deployment to confirm your real account loads and created expenses persist across page reloads.
