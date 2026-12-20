# RupeeLedger — Personal Expense Tracker

RupeeLedger is a full-stack personal INR expense tracker built from the Expense Tracker Software Requirements Specification (SRS v1.0). It replaces the temporary in-memory list baseline described in Appendix A (`Unlox_minor.project_6.ipynb`) with persistent PostgreSQL storage, private authenticated user accounts, fixed-precision decimal math, interactive reports, and filtered CSV exports.

> **Architecture Note:** This workspace runs on **React + Vite + TypeScript + Express + PostgreSQL (Drizzle ORM)** with **Firebase Authentication** rather than Python/Flask, preserving every functional, data-integrity, and security requirement from the SRS. The original `Unlox_minor.project_6.ipynb` file was not attached in the workspace; all Appendix A baseline routes, categories, fields, and validation rules are implemented in full.

## Key Features

- **Private User Accounts (FR-01 to FR-03):** Google sign-in via Firebase Auth with cryptographic server-side ID token verification on every protected `/api/*` route. Every query, edit, delete, report, and CSV export is strictly scoped to the authenticated user's record ID.
- **Dashboard (FR-04, FR-11):** Summary KPIs (total spending, expense count, average entry, top category), optional monthly spending goal progress bar, 6-month trend bar chart with accessible screen-reader summary table, category breakdown, and recent transactions.
- **Full Expense CRUD & Validation (FR-05 to FR-12):** Add, edit, view, and delete expenses with title (1–50 chars), positive INR amount (`0.01` to `10,000,000.00`, max 2 decimals), category, date (`YYYY-MM-DD`), and optional notes. Validation runs on both client and server.
- **Exact Money Math:** Stored in PostgreSQL as `NUMERIC(12, 2)` with database check constraints (`amount > 0 AND amount <= 10000000.00`). All aggregations use integer paise (`BigInt`) arithmetic to prevent floating-point rounding drift.
- **Search, Filter, Sort & Pagination (FR-08):** Filter by category and date range, search title/notes/category, sort by date, amount, or title, and browse paginated tables on desktop or readable cards on mobile.
- **Default & Custom Categories:** Default categories seeded idempotently as `Food`, `Travel`, `Shopping`, `Bills`, `Education`, and `Other`. Users can create and remove unused custom categories from Account settings.
- **Confirmation Safeguards (FR-10, FR-13):** Accessible confirmation dialogs protect expense deletion, Clear All (scoped strictly to the current user), custom category removal, and permanent account deletion.
- **Filtered CSV Export (FR-16):** Downloads filtered expenses as RFC-safe CSV with spreadsheet formula-injection neutralization.
- **Isolated Demo Workspace:** Visitors can explore all screens using deterministic in-memory sample data (`Demo Workspace`), completely isolated from real user accounts in PostgreSQL.
- **About & Help Page (FR-14):** Describes core capabilities, default categories, quick-start guidance, and privacy boundaries (no bank linking, no payment processing, no financial advice).

## Folder Structure

```text
/
├── server.ts                  # Express server, API routes, /health, Vite dev middleware
├── index.html                 # HTML entry, metadata, Google Fonts
├── package.json               # Scripts (dev, build, start, lint, test)
├── .env.example               # Placeholder environment variables
├── firebase-applet-config.json# Public Firebase web config
└── src/
    ├── App.tsx                # Application shell, routing, auth state, dialogs
    ├── index.css              # Tailwind v4 design tokens and base typography
    ├── main.tsx               # React root entry
    ├── assets/images/         # Generated editorial photography
    ├── db/
    │   ├── schema.ts          # Drizzle PostgreSQL tables, indexes, constraints
    │   ├── drizzle.config.ts  # Drizzle Kit migration configuration
    │   ├── index.ts           # Lazy pg.Pool connection using SQL_* env vars
    │   └── repository.ts      # Parameterized Drizzle CRUD with ownership checks
    ├── middleware/
    │   └── auth.ts            # Firebase Admin Bearer token verifier
    ├── lib/
    │   ├── types.ts           # Shared TypeScript models & default categories
    │   ├── money.ts           # Exact BigInt paise arithmetic & INR formatting
    │   ├── validation.ts      # Shared client/server validation rules (FR-06, FR-12)
    │   ├── analytics.ts       # Filtering, sorting, pagination, summaries, CSV export
    │   ├── demoData.ts        # Isolated in-memory demo dataset
    │   ├── firebase.ts        # Client Firebase Auth helper
    │   ├── firebase-admin.ts  # Server Firebase Admin initializer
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

- `SQL_HOST` — PostgreSQL host or Cloud SQL Unix socket directory
- `SQL_USER` — Runtime database user
- `SQL_PASSWORD` — Runtime database password
- `SQL_DB_NAME` — PostgreSQL database name
- `SQL_ADMIN_USER` / `SQL_ADMIN_PASSWORD` — Admin credentials for schema migrations (dev only)
- `NODE_ENV` — `development` or `production`
- `PORT` — Server port (defaults to `3000`)

## Running Locally & Testing

```bash
# Install dependencies
npm install

# Run unit tests (money math, validation, filtering, summaries, CSV safety)
npm test

# Push PostgreSQL schema via Drizzle Kit
npx drizzle-kit push --config=src/db/drizzle.config.ts

# Start development server on http://localhost:3000
npm run dev

# Build and start for production
npm run build
NODE_ENV=production npm start
```
