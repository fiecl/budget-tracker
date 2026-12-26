# Budget Tracker — API Reference

Backend runs on **http://localhost:8081** (host-mapped from container port 8080).

## 🌐 Interactive Swagger UI

Once the backend is running, open:

- **Swagger UI:** http://localhost:8081/swagger-ui.html
- **OpenAPI JSON:** http://localhost:8081/v3/api-docs

The Swagger UI lets you browse every endpoint, inspect request/response schemas, and **Try it out** right from the browser.

---

## Base URL
```
http://localhost:8081
```

All endpoints return/accept **JSON**. Money values use plain decimals (e.g. `5000.00`). Dates use ISO format: `yyyy-MM-dd`.

---

## 🔒 Authentication

The API is protected by **JWT (HS256)**. Every endpoint except `/api/auth/**` and the Swagger routes requires the token in the `Authorization` header.

**Default seed user** (created on first boot):
- Username: `sakitenma`
- Password: `sakitenma`

### Register a new user
```bash
curl -X POST http://localhost:8081/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{ "username": "alice", "password": "wonderland" }'
```
Response:
```json
{
  "token": "eyJhbGci...",
  "user": { "id": 2, "username": "alice" },
  "ttlSeconds": 2592000
}
```
On registration, **default categories are seeded** for the new user.

### Log in
```bash
curl -X POST http://localhost:8081/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{ "username": "sakitenma", "password": "sakitenma" }'
```
Same response shape as register.

### Verify the current token / fetch the user
```bash
curl http://localhost:8081/api/auth/me \
  -H "Authorization: Bearer $TOKEN"
```

### Using the token on every other request
```bash
TOKEN=$(curl -s -X POST http://localhost:8081/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"sakitenma","password":"sakitenma"}' | jq -r .token)

curl http://localhost:8081/api/salaries \
  -H "Authorization: Bearer $TOKEN"
```

Password rules are lenient (any non-empty string); passwords are **BCrypt**-hashed server-side.

### Token lifetime
Default is **30 days**. Override via env:
- `APP_JWT_SECRET` — HS256 signing secret (must be ≥ 32 bytes)
- `APP_JWT_TTL` — seconds

### 401 responses
Expired or missing tokens get `401 Unauthorized`. The frontend's HTTP interceptor clears the stored token and redirects to `/login` on a 401.

---

## CORS
`http://localhost:4200`, `http://localhost:4201`, and `http://localhost` are whitelisted in `SecurityConfig.java`. Add more there if you proxy behind a different origin.

---

# Endpoints

Everything below is **user-scoped** — the backend returns only records owned by the authenticated user, and `POST`/`PUT` automatically stamp the current user's id onto new/updated records. Attempts to access another user's records return `404`.

---

## 🏷️ Categories — `/api/categories`

User-managed labels for Expense / Bill / Debt / Saving records. These power the dropdowns in the UI.

### List all (any type)
```bash
curl http://localhost:8081/api/categories \
  -H "Authorization: Bearer $TOKEN"
```
```json
[
  { "id": 1, "type": "EXPENSE", "name": "Food", "createdAt": "..." },
  { "id": 2, "type": "BILL",    "name": "Rent", "createdAt": "..." }
]
```

### List filtered by type
```bash
curl "http://localhost:8081/api/categories?type=EXPENSE" \
  -H "Authorization: Bearer $TOKEN"
```
Valid `type` values: `EXPENSE`, `BILL`, `DEBT`, `SAVING`.

### Create
```bash
curl -X POST http://localhost:8081/api/categories \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "type": "EXPENSE", "name": "Pets" }'
```
Duplicate names (case-insensitive) within a type are rejected with `400`.

### Rename
```bash
curl -X PUT http://localhost:8081/api/categories/5 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "type": "EXPENSE", "name": "Pets & Vet" }'
```
`type` is accepted but the backend only updates the name; type is immutable.

### Delete
```bash
curl -X DELETE http://localhost:8081/api/categories/5 \
  -H "Authorization: Bearer $TOKEN"
```
Deleting a category only removes the autocomplete option — existing records that already use that label keep it.

---

## 💵 Salary — `/api/salaries`

### List all
```bash
curl http://localhost:8081/api/salaries \
  -H "Authorization: Bearer $TOKEN"
```
```json
[
  {
    "id": 1,
    "userId": 1,
    "source": "Day Job",
    "bankName": "BPI",
    "amount": 50000.00,
    "effectiveFrom": "2026-01-01",
    "effectiveTo": null
  }
]
```

### Create
```bash
curl -X POST http://localhost:8081/api/salaries \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "source": "Day Job",
    "bankName": "BPI",
    "amount": 50000,
    "effectiveFrom": "2026-01-01"
  }'
```
If `effectiveFrom` is omitted, defaults to the 1st of the current month.

### Update (in-place)
Edits name/bank/amount of the same record. Use **only** for fixing typos.
```bash
curl -X PUT http://localhost:8081/api/salaries/1 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "source": "Day Job", "bankName": "BPI", "amount": 50000 }'
```

### Create new version (raise / pay cut — preserves history)
```bash
curl -X POST http://localhost:8081/api/salaries/1/version \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "amount": 60000, "effectiveFrom": "2026-04-01" }'
```
Closes record 1 (`effectiveTo = 2026-03-31`) and creates a new record with the new amount active from April.

### Delete (hard)
```bash
curl -X DELETE http://localhost:8081/api/salaries/1 \
  -H "Authorization: Bearer $TOKEN"
```

---

## 💳 Debt — `/api/debts`

Each debt has a monthly payment amount and a lifecycle window (`firstActiveMonth` → `endDate`). `remainingMonths` is **live-computed** from `endDate` on every read.

### List
```bash
curl http://localhost:8081/api/debts \
  -H "Authorization: Bearer $TOKEN"
```

### Create
```bash
curl -X POST http://localhost:8081/api/debts \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Honda Civic",
    "amount": 12000,
    "remainingMonths": 24,
    "category": "Auto Loan"
  }'
```
- `amount` is the **monthly payment** (not total loan amount)
- `firstActiveMonth` is auto-set to the 1st of the month **after** today
- `endDate` is auto-set to `firstActiveMonth + remainingMonths`

### Update
```bash
curl -X PUT http://localhost:8081/api/debts/1 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "name":"Honda Civic", "amount":12500, "remainingMonths":20, "category":"Auto Loan" }'
```
Changing `remainingMonths` recomputes `endDate`.

### Delete (hard)
```bash
curl -X DELETE http://localhost:8081/api/debts/1 \
  -H "Authorization: Bearer $TOKEN"
```

---

## 📄 Monthly Bills — `/api/monthly-bills`

Same shape as Salary + `effectiveFrom/To`.

### Create
```bash
curl -X POST http://localhost:8081/api/monthly-bills \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Meralco",
    "amount": 2500,
    "category": "Utilities",
    "effectiveFrom": "2026-01-01"
  }'
```

### New version (bill amount changes)
```bash
curl -X POST http://localhost:8081/api/monthly-bills/5/version \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "amount": 2800, "effectiveFrom": "2026-05-01" }'
```

### Delete (hard — also unlinks any expenses that pointed at this bill)
```bash
curl -X DELETE http://localhost:8081/api/monthly-bills/5 \
  -H "Authorization: Bearer $TOKEN"
```

---

## 🏦 Savings accounts — `/api/savings`

**Balance is computed from transactions.** The `amount` field in responses reflects the current balance.

### List
```bash
curl http://localhost:8081/api/savings \
  -H "Authorization: Bearer $TOKEN"
```

### Create
```bash
curl -X POST http://localhost:8081/api/savings \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "bankName": "BPI", "category": "Emergency Fund", "amount": 50000 }'
```
If `amount > 0`, an "Initial deposit" transaction is auto-created.

### Update account details (bank/category only)
```bash
curl -X PUT http://localhost:8081/api/savings/1 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "bankName": "BPI", "category": "Emergency Fund" }'
```

### Delete
```bash
curl -X DELETE http://localhost:8081/api/savings/1 \
  -H "Authorization: Bearer $TOKEN"
```
Deletes the account, all its transactions, **and** unlinks any adhoc expenses that were deducting from this account (so no dangling `linkedTransactionId` is left behind).

---

## 💸 Saving Transactions

Deposits, withdrawals, and transfers.

### List all transactions for the current user (powers the Transaction History page)
```bash
curl http://localhost:8081/api/savings/transactions \
  -H "Authorization: Bearer $TOKEN"
```

### List transactions for one account
```bash
curl http://localhost:8081/api/savings/1/transactions \
  -H "Authorization: Bearer $TOKEN"
```

### Record a deposit
```bash
curl -X POST http://localhost:8081/api/savings/1/transactions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "DEPOSIT",
    "amount": 5000,
    "transactionDate": "2026-03-15",
    "note": "Salary allocation"
  }'
```

### Record a withdrawal
```bash
curl -X POST http://localhost:8081/api/savings/1/transactions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "WITHDRAWAL",
    "amount": 2000,
    "transactionDate": "2026-03-20",
    "note": "ATM"
  }'
```

### Delete a transaction
```bash
curl -X DELETE http://localhost:8081/api/savings/transactions/42 \
  -H "Authorization: Bearer $TOKEN"
```
If part of a transfer, **both sides** of the transfer are deleted.

### Transfer between accounts
```bash
curl -X POST http://localhost:8081/api/savings/transfer \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "fromSavingId": 1,
    "toSavingId": 2,
    "amount": 10000,
    "transactionDate": "2026-03-15",
    "note": "Rebalancing"
  }'
```
Creates two linked transactions atomically, sharing a `transferGroupId`.

### Expense-linked transactions
Withdrawals created automatically from an adhoc expense (via the `savingId` field on `/api/expenses`) carry a `sourceExpenseId` pointing back to the originating expense. The Transaction History UI uses this to show "🧾 From expense" badges.

---

## 🛒 Adhoc Expenses — `/api/expenses`

### List (filtered by month)
```bash
curl "http://localhost:8081/api/expenses?year=2026&month=3" \
  -H "Authorization: Bearer $TOKEN"
```
Or omit params for all:
```bash
curl http://localhost:8081/api/expenses \
  -H "Authorization: Bearer $TOKEN"
```

### Create
```bash
curl -X POST http://localhost:8081/api/expenses \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Groceries",
    "amount": 850,
    "category": "Food",
    "expenseDate": "2026-03-15",
    "monthlyBillId": 5,
    "savingId": 1
  }'
```
- `monthlyBillId` is optional — link to a bill to prevent double-counting
- `savingId` is optional — link to a savings bank to auto-create a matching `WITHDRAWAL` SavingTransaction (note: `"Expense: <name>"`, `sourceExpenseId` set to the new expense id). The backend stores the created transaction's id on the expense as `linkedTransactionId` for auto-sync.

### Update
```bash
curl -X PUT http://localhost:8081/api/expenses/10 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Groceries + Toiletries",
    "amount": 1200,
    "category": "Groceries",
    "expenseDate": "2026-03-15",
    "monthlyBillId": 5,
    "savingId": 1
  }'
```

**Auto-sync** of the linked SavingTransaction happens on update:
- Changing `amount`/`expenseDate`/`name` → linked withdrawal updates
- Changing `savingId` to a different account → old withdrawal deleted, new one created
- Setting `savingId` to `null` → linked withdrawal removed
- Setting `savingId` from `null` to a value → new linked withdrawal created

### Delete
```bash
curl -X DELETE http://localhost:8081/api/expenses/10 \
  -H "Authorization: Bearer $TOKEN"
```
If the expense has a `linkedTransactionId`, the linked withdrawal is **also deleted**.

---

## 📅 Weekly Budget — `/api/weekly-budget`

Per-user singleton for the weekly spending target.

### Get (auto-creates with `amount = 0` if missing for this user)
```bash
curl http://localhost:8081/api/weekly-budget \
  -H "Authorization: Bearer $TOKEN"
```
```json
{ "id": 1, "userId": 1, "amount": 2500.00 }
```

### Update
```bash
curl -X PUT http://localhost:8081/api/weekly-budget \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "amount": 3000 }'
```

---

## 📈 Summary — `/api/summary`
Dashboard KPIs for the current month, scoped to the current user.

```bash
curl http://localhost:8081/api/summary \
  -H "Authorization: Bearer $TOKEN"
```
```json
{
  "totalSalaries": 50000.00,
  "totalMonthlyDebt": 12000.00,
  "totalMonthlyBills": 8500.00,
  "plannedMonthlyBills": 8500.00,
  "unlinkedExpenses": 500.00,
  "totalSavings": 85000.00,
  "monthlyNetSavings": 29000.00,
  "savingsByBank": { "BPI": 50000.00, "BDO": 35000.00 }
}
```

---

## 📅 Monthly — `/api/monthly?year=X&month=Y`
Full data for a specific month, incl. bill breakdown.

```bash
curl "http://localhost:8081/api/monthly?year=2026&month=3" \
  -H "Authorization: Bearer $TOKEN"
```
```json
{
  "year": 2026,
  "month": 3,
  "totalSalaries": 50000.00,
  "totalMonthlyDebt": 12000.00,
  "totalMonthlyBills": 8500.00,
  "plannedMonthlyBills": 8500.00,
  "unlinkedExpenses": 500.00,
  "totalExpenses": 800.00,
  "remaining": 29000.00,
  "expenses": [ /* ... */ ],
  "expensesByCategory": { "Food": 800.00 },
  "billBreakdown": [
    {
      "billId": 5,
      "billName": "Food Budget",
      "category": "Food",
      "budget": 8000.00,
      "linkedSpent": 300.00,
      "effective": 8000.00,
      "overBudget": false
    }
  ]
}
```

---

## 🔮 Forecast — `/api/forecast?months=N`

```bash
curl "http://localhost:8081/api/forecast?months=12" \
  -H "Authorization: Bearer $TOKEN"
```
```json
{
  "startingSavings": 85000.00,
  "entries": [
    {
      "yearMonth": "2026-03",
      "label": "MAR 2026",
      "salaries": 50000.00,
      "debtPayment": 12000.00,
      "bills": 8500.00,
      "activeDebts": 2,
      "monthlyNet": 29500.00,
      "cumulativeSavings": 29500.00,
      "projectedTotalSavings": 85000.00
    }
  ]
}
```
Note: the **first entry** (current month) has `projectedTotalSavings` equal to the **starting** savings balance — this month's net is applied to subsequent months.

---

# Quick seeding recipes

## End-to-end seed of a complete profile (shell)

```bash
BASE=http://localhost:8081

# 1. Log in
TOKEN=$(curl -s -X POST $BASE/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"sakitenma","password":"sakitenma"}' | jq -r .token)
AUTH="Authorization: Bearer $TOKEN"
CT="Content-Type: application/json"

# 2. Salary
curl -s -X POST $BASE/api/salaries -H "$AUTH" -H "$CT" \
  -d '{"source":"Day Job","bankName":"BPI","amount":50000,"effectiveFrom":"2026-01-01"}'

# 3. Debts
for name in "Honda Civic:12000:24:Auto Loan" "Credit Card:5000:10:Credit Card"; do
  IFS=":" read n a m c <<< "$name"
  curl -s -X POST $BASE/api/debts -H "$AUTH" -H "$CT" \
    -d "{\"name\":\"$n\",\"amount\":$a,\"remainingMonths\":$m,\"category\":\"$c\"}"
done

# 4. Monthly bills
for b in "Rent:15000:Rent" "Meralco:2500:Utilities" "Internet:2000:Internet"; do
  IFS=":" read n a c <<< "$b"
  curl -s -X POST $BASE/api/monthly-bills -H "$AUTH" -H "$CT" \
    -d "{\"name\":\"$n\",\"amount\":$a,\"category\":\"$c\"}"
done

# 5. Savings
curl -s -X POST $BASE/api/savings -H "$AUTH" -H "$CT" \
  -d '{"bankName":"BPI","category":"Emergency Fund","amount":50000}'
curl -s -X POST $BASE/api/savings -H "$AUTH" -H "$CT" \
  -d '{"bankName":"BDO","category":"Investment","amount":100000}'

# 6. Weekly target
curl -s -X PUT $BASE/api/weekly-budget -H "$AUTH" -H "$CT" \
  -d '{"amount":3000}'

# 7. A custom category
curl -s -X POST $BASE/api/categories -H "$AUTH" -H "$CT" \
  -d '{"type":"EXPENSE","name":"Pets"}'

# 8. An expense linked to both a bill and a savings bank (auto-withdraw)
curl -s -X POST $BASE/api/expenses -H "$AUTH" -H "$CT" \
  -d '{"name":"Rent payment","amount":15000,"category":"Rent","expenseDate":"2026-03-01","monthlyBillId":1,"savingId":1}'
```

---

# Direct database access

If you prefer SQL, you can `docker exec` into the Postgres container:

```bash
docker exec -it budget-db psql -U budget -d budgetdb
```

Tables:
- `users` · `categories`
- `salaries` · `debts` · `monthly_bills` · `savings` · `saving_transactions` · `expenses`
- `weekly_budget`

Every entity (except `users` itself) carries a `user_id` column — remember to scope your own queries.

Example — list all savings with computed balances for a user:
```sql
SELECT s.id, s.bank_name, s.category,
       COALESCE(SUM(CASE WHEN t.type = 'DEPOSIT' THEN t.amount ELSE -t.amount END), 0) AS balance
FROM savings s
LEFT JOIN saving_transactions t ON t.saving_id = s.id AND t.user_id = s.user_id
WHERE s.user_id = (SELECT id FROM users WHERE username = 'sakitenma')
GROUP BY s.id;
```

---

# Error responses

- **400** — validation failed (missing required field, negative amount, duplicate category name)
- **401** — missing, expired, or invalid JWT (also returned by `/api/auth/login` on wrong credentials)
- **404** — resource not found **or** not owned by the current user (deliberately indistinguishable)
- **204** — success with no body (DELETE)
- **200** / **201** — success with body (GET, POST, PUT)

All endpoints are backed by `@Valid` JSR-303 validation. Negative amounts and blank required fields return 400.
