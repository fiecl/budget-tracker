# Budget Tracker — API Reference

Backend runs on **http://localhost:8081** (host-mapped from container port 8080).

## 🌐 Interactive Swagger UI

Once the backend is running, open:

- **Swagger UI:** http://localhost:8081/swagger-ui.html
- **OpenAPI JSON:** http://localhost:8081/v3/api-docs

The Swagger UI lets you browse every endpoint, inspect request/response schemas, and **Try it out** right from the browser — ideal for manually seeding categories or bulk-inserting records.

---

## Base URL
```
http://localhost:8081
```

All endpoints return/accept **JSON**. Money values use plain decimals (e.g. `5000.00`). Dates use ISO format: `yyyy-MM-dd`.

## Authentication
None. Dev-only app; don't expose to the public internet.

## CORS
`http://localhost:4200`, `http://localhost:4201`, and `http://localhost` are whitelisted in `CorsConfig.java`. Add more there if you proxy behind a different origin.

---

# Endpoints

## 💵 Salary — `/api/salaries`

### List all
```bash
curl http://localhost:8081/api/salaries
```
```json
[
  {
    "id": 1,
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
  -H "Content-Type: application/json" \
  -d '{ "source": "Day Job", "bankName": "BPI", "amount": 50000 }'
```

### Create new version (raise / pay cut — preserves history)
```bash
curl -X POST http://localhost:8081/api/salaries/1/version \
  -H "Content-Type: application/json" \
  -d '{ "amount": 60000, "effectiveFrom": "2026-04-01" }'
```
Closes record 1 (`effectiveTo = 2026-03-31`) and creates a new record with the new amount active from April.

### End / soft-delete
```bash
curl -X DELETE http://localhost:8081/api/salaries/1
```
Sets `effectiveTo = yesterday`. Record stays in the DB for historical months.

### Hard delete (destroys audit trail)
```bash
curl -X DELETE "http://localhost:8081/api/salaries/1?hard=true"
```

---

## 💳 Debt — `/api/debts`

### List
```bash
curl http://localhost:8081/api/debts
```

### Create
```bash
curl -X POST http://localhost:8081/api/debts \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Honda Civic",
    "amount": 12000,
    "remainingMonths": 24,
    "category": "Car"
  }'
```
`amount` is the **monthly payment** (not total loan amount).

### Update, Delete
Standard REST: `PUT /api/debts/{id}`, `DELETE /api/debts/{id}` (hard delete).

---

## 📄 Monthly Bills — `/api/monthly-bills`

Same shape as Salary + `effectiveFrom/To`.

### Create
```bash
curl -X POST http://localhost:8081/api/monthly-bills \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Meralco",
    "amount": 2500,
    "category": "Electricity",
    "effectiveFrom": "2026-01-01"
  }'
```

### New version (bill amount changes)
```bash
curl -X POST http://localhost:8081/api/monthly-bills/5/version \
  -H "Content-Type: application/json" \
  -d '{ "amount": 2800, "effectiveFrom": "2026-05-01" }'
```

### Delete (soft-end)
```bash
curl -X DELETE http://localhost:8081/api/monthly-bills/5
# or hard delete:
curl -X DELETE "http://localhost:8081/api/monthly-bills/5?hard=true"
```

---

## 🏦 Savings accounts — `/api/savings`

**Balance is computed from transactions.** The `amount` field in responses reflects the current balance.

### List
```bash
curl http://localhost:8081/api/savings
```
```json
[
  { "id": 1, "bankName": "BPI", "category": "Emergency Fund", "amount": 50000.00 }
]
```

### Create
```bash
curl -X POST http://localhost:8081/api/savings \
  -H "Content-Type: application/json" \
  -d '{ "bankName": "BPI", "category": "Emergency Fund", "amount": 50000 }'
```
If `amount > 0`, an "Initial deposit" transaction is auto-created.

### Update account details (bank/category only)
```bash
curl -X PUT http://localhost:8081/api/savings/1 \
  -H "Content-Type: application/json" \
  -d '{ "bankName": "BPI", "category": "Emergency Fund" }'
```

### Delete
```bash
curl -X DELETE http://localhost:8081/api/savings/1
```
Deletes the account and **all its transactions**.

---

## 💸 Saving Transactions — `/api/savings/{savingId}/transactions`

### List transactions for an account
```bash
curl http://localhost:8081/api/savings/1/transactions
```

### Record a deposit
```bash
curl -X POST http://localhost:8081/api/savings/1/transactions \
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
curl -X DELETE http://localhost:8081/api/savings/transactions/42
```
If part of a transfer, **both sides** of the transfer are deleted.

### Transfer between accounts
```bash
curl -X POST http://localhost:8081/api/savings/transfer \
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

---

## 🛒 Adhoc Expenses — `/api/expenses`

### List (filtered by month)
```bash
curl "http://localhost:8081/api/expenses?year=2026&month=3"
```
Or omit params for all:
```bash
curl http://localhost:8081/api/expenses
```

### Create
```bash
curl -X POST http://localhost:8081/api/expenses \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Groceries",
    "amount": 850,
    "category": "Food",
    "expenseDate": "2026-03-15",
    "monthlyBillId": 5
  }'
```
`monthlyBillId` is optional — link to a bill to prevent double-counting.

### Update, Delete
`PUT /api/expenses/{id}`, `DELETE /api/expenses/{id}`.

---

## 📈 Summary — `/api/summary`
Dashboard KPIs for the current month.

```bash
curl http://localhost:8081/api/summary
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
curl "http://localhost:8081/api/monthly?year=2026&month=3"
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
  "expenses": [ {...} ],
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
curl "http://localhost:8081/api/forecast?months=12"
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
      "projectedTotalSavings": 114500.00
    }
  ]
}
```

---

# Quick seeding recipes

## Seed a complete month (shell)
```bash
BASE=http://localhost:8081

# Salary
curl -s -X POST $BASE/api/salaries -H "Content-Type: application/json" \
  -d '{"source":"Day Job","bankName":"BPI","amount":50000,"effectiveFrom":"2026-01-01"}'

# Debts
for name in "Honda Civic:12000:24:Car" "Credit Card:5000:10:Credit Card"; do
  IFS=":" read n a m c <<< "$name"
  curl -s -X POST $BASE/api/debts -H "Content-Type: application/json" \
    -d "{\"name\":\"$n\",\"amount\":$a,\"remainingMonths\":$m,\"category\":\"$c\"}"
done

# Monthly bills
for b in "Rent:15000:Rent" "Meralco:2500:Electricity" "Internet:2000:Internet"; do
  IFS=":" read n a c <<< "$b"
  curl -s -X POST $BASE/api/monthly-bills -H "Content-Type: application/json" \
    -d "{\"name\":\"$n\",\"amount\":$a,\"category\":\"$c\"}"
done

# Savings
curl -s -X POST $BASE/api/savings -H "Content-Type: application/json" \
  -d '{"bankName":"BPI","category":"Emergency Fund","amount":50000}'
curl -s -X POST $BASE/api/savings -H "Content-Type: application/json" \
  -d '{"bankName":"BDO","category":"Investment","amount":100000}'
```

---

# Direct database access

If you prefer SQL, you can `docker exec` into the Postgres container:

```bash
docker exec -it budget-db psql -U budget -d budgetdb
```

Tables:
- `salaries` · `debts` · `monthly_bills` · `savings` · `saving_transactions` · `expenses`

Example — list all savings with computed balances:
```sql
SELECT s.id, s.bank_name, s.category,
       COALESCE(SUM(CASE WHEN t.type = 'DEPOSIT' THEN t.amount ELSE -t.amount END), 0) AS balance
FROM savings s
LEFT JOIN saving_transactions t ON t.saving_id = s.id
GROUP BY s.id;
```

---

# Error responses

- **400** — validation failed (missing required field, negative amount)
- **404** — resource not found
- **204** — success with no body (DELETE)
- **200** / **201** — success with body (GET, POST, PUT)

All endpoints are backed by `@Valid` JSR-303 validation. Negative amounts and blank required fields return 400.
