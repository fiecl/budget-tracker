# Budget Tracker 💰

A dockerized budget tracking app built with:
- **Frontend**: Angular 17 (standalone components) + Tailwind CSS
- **Backend**: Spring Boot 3 + Java 17 + Spring Data JPA
- **Database**: PostgreSQL 16
- **Orchestration**: Docker Compose

## Features
- 📊 **Dashboard** with 4 KPI cards (Salary, Monthly Debt, Total Savings, Monthly Net)
- 💵 **Salary sources** — track per-source income and which bank it goes to
- 💳 **Debt tracker** — amount, remaining months, category; auto-calculates monthly cost
- 🏦 **Savings per bank** — each category can live in a different bank, automatically totaled
- ⚖️ **Monthly net savings** = Total Salaries − Sum of (Debt Amount / Remaining Months)
- ✨ Modern UI with gradients, cards, and smooth interactions

## Quick start

Requires: Docker + Docker Compose.

```bash
docker compose up --build
```

Then open:
- Frontend: http://localhost:4200
- Backend API: http://localhost:8080/api/summary
- Postgres: localhost:5432 (user `budget`, pass `budget`, db `budgetdb`)

Stop it with `Ctrl+C`, and `docker compose down` to clean up.

To wipe the database too:
```bash
docker compose down -v
```

## API

| Method | Path                | Purpose                     |
|--------|---------------------|-----------------------------|
| GET    | /api/salaries       | list salaries               |
| POST   | /api/salaries       | create salary               |
| PUT    | /api/salaries/{id}  | update salary               |
| DELETE | /api/salaries/{id}  | delete salary               |
| GET    | /api/debts          | list debts                  |
| POST   | /api/debts          | create debt                 |
| PUT    | /api/debts/{id}     | update debt                 |
| DELETE | /api/debts/{id}     | delete debt                 |
| GET    | /api/savings        | list savings                |
| POST   | /api/savings        | create savings entry        |
| PUT    | /api/savings/{id}   | update savings entry        |
| DELETE | /api/savings/{id}   | delete savings entry        |
| GET    | /api/summary        | totals + monthly net saving |

## Project layout
```
budget-tracker/
├── docker-compose.yml
├── backend/        # Spring Boot
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/main/java/com/budget/app/...
└── frontend/       # Angular
    ├── Dockerfile
    ├── package.json
    ├── angular.json
    └── src/...
```

## Changing currency
The frontend uses PHP (₱) by default. Open `frontend/src/app/app.component.ts`
and change the `currency: 'PHP'` option in `formatMoney()` to `'USD'`, `'EUR'`,
etc.

## Dev notes
- Hibernate `ddl-auto=update` creates tables on first run.
- CORS is enabled for `http://localhost:4200` and `http://localhost`.
- The Angular app reads the backend URL from `window.__API_BASE__` if set,
  otherwise defaults to `http://localhost:8080`.
