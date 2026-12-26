# Budget Tracker 💰

A dockerized personal budget-tracking app with multi-user auth. Built with:

- **Frontend**: Angular 17 (standalone components, signals) + Tailwind CSS
- **Backend**: Spring Boot 3 + Java 17 + Spring Data JPA + Spring Security (JWT)
- **Database**: PostgreSQL 16
- **Orchestration**: Docker Compose

## Highlights

- 🔒 **Multi-user auth** with JWT — register, log in, log out; data is fully isolated per user
- 📊 **5 pages**: Dashboard · Weekly · Monthly & Forecast · Transactions · Insights
- 💵 **Salary sources** with effective-date versioning (handle raises without breaking history)
- 💳 **Debt tracker** with month-based lifecycle and auto-decrementing remaining months
- 🏦 **Savings accounts** with transaction-based balances, inter-bank transfers, and full history
- 🧾 **Adhoc expenses** that can be linked to monthly bills (anti-double-counting) **and/or** a savings bank (auto-withdrawal)
- 📅 **Weekly tracking** with a target budget and progress chart
- ⚙️ **User-managed categories** — add your own via a Settings page (no code changes)
- 🎨 **9 pastel accent palettes** + light/dark mode (saved per user in browser)
- 📈 **Forecast** with effective-date-aware projections, debt payoff milestones, total-savings compounding
- 🍰 **Insights** page with 5 donut charts
- 💸 **Transaction History** page with filters by date/type/account and smart delete rules

## Quick start

Requires: Docker + Docker Compose.

```bash
docker compose up --build
```

Then open:

| Service | URL |
|---|---|
| Frontend | http://localhost:4201 |
| Backend API | http://localhost:8081 |
| Swagger / OpenAPI | http://localhost:8081/swagger-ui.html |
| Postgres | localhost:5434 (user `budget`, pass `budget`, db `budgetdb`) |

Stop it with `Ctrl+C`, and `docker compose down` to clean up.

**To wipe the database too (nuclear reset — destroys all users and all records):**
```bash
docker compose down -v
```

## Default login

On first startup, a seed user is created automatically so any pre-existing data stays accessible:

- **Username:** `sakitenma`
- **Password:** `sakitenma`

Any records already in the database (from before auth was added) are automatically assigned to this user by the `DataOwnershipMigration` command runner. You can also register new accounts from the login page.

## Feature overview (see `FEATURES.md` for the full tour)

- **Dashboard** — KPI tiles + inline add/edit forms for every entity + collapsible tabular view
- **Weekly** — current week's expenses, target budget, historical trend chart
- **Monthly & Forecast** — per-month audit, bill vs. linked-spend breakdown, debt timeline, rolling N-month forecast
- **Transactions** — every deposit/withdrawal/transfer across all savings accounts, with filters and totals
- **Insights** — 5 donut charts for composition at a glance
- **Settings** — manage categories (expenses, bills, debts, savings)

## API

See `API.md` for the full endpoint reference with curl examples. The highlights:

| Group | Base |
|---|---|
| Auth (register / login / me) | `/api/auth` |
| Categories | `/api/categories` |
| Salaries | `/api/salaries` |
| Debts | `/api/debts` |
| Monthly Bills | `/api/monthly-bills` |
| Savings accounts | `/api/savings` |
| Saving transactions | `/api/savings/{id}/transactions`, `/api/savings/transfer`, `/api/savings/transactions` |
| Adhoc Expenses | `/api/expenses` |
| Weekly target | `/api/weekly-budget` |
| Current-month summary | `/api/summary` |
| Specific-month detail | `/api/monthly?year=X&month=Y` |
| Multi-month forecast | `/api/forecast?months=N` |

**All non-auth endpoints require** `Authorization: Bearer <JWT>` — see API.md.

## Project layout

```
budget-tracker/
├── docker-compose.yml
├── README.md
├── FEATURES.md
├── API.md
├── backend/                                       # Spring Boot
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/main/java/com/budget/app/
│       ├── config/                                 # Security, CORS, migrations
│       ├── controller/                             # REST endpoints
│       ├── entity/                                 # JPA entities
│       ├── repository/                             # Spring Data repos
│       └── service/                                # Helpers (JWT, CurrentUser, CategorySeeder)
└── frontend/                                       # Angular
    ├── Dockerfile
    ├── package.json
    ├── angular.json
    └── src/app/
        ├── components/                             # Dashboard, Weekly, Monthly, Insights, Transactions, Settings, Login, Confirm dialog
        ├── services/                               # api.service, auth.service, auth.guard, auth.interceptor
        └── models/                                 # TS interfaces
```

## Dev notes

- Hibernate `ddl-auto=update` creates and updates tables on every boot.
- CORS is configured in `SecurityConfig.java` for `http://localhost:4200`, `4201`, and `localhost`.
- The Angular app reads the backend URL from `window.__API_BASE__` if set, otherwise defaults to `http://localhost:8081`.
- JWT secret is configurable via `APP_JWT_SECRET` env var (default is a dev placeholder — change for production).
- JWT lifetime is 30 days by default; override with `APP_JWT_TTL` (seconds).
- Default currency symbol is PHP (₱) — change in `formatMoney` on the relevant components.

## Changing currency

The frontend shows PHP (₱) by default. Change the `formatMoney()` helper's currency code in the relevant component(s) (e.g. `'USD'`, `'EUR'`) and rebuild the frontend.
