# Budget Tracker — Features

A personal finance tracker you host yourself. Angular frontend, Spring Boot API, PostgreSQL storage, all dockerized.

**Open the app:** http://localhost:4201 after `docker compose up`.

---

## 🎨 Theme

- **Dark & light mode** — toggle in the top-right. Respects your OS preference on first visit, saved to localStorage after.
- **9 pastel accent colors** — palette picker next to the dark-mode toggle:
  Mint · Sky · Lavender · Pink · Peach · Sage · Coral · Butter · Periwinkle. Choice persists.
- All colors re-tint buttons, gradients, links, focus rings, shadows via CSS variables.

---

## 📊 Three pages (top nav)

### 🏠 Dashboard
At-a-glance overview + add/edit all your records.

**KPI row (top):**
- **Net Salary** — total of currently-active salary sources
- **Debt (mo)** — total monthly debt payments
- **Bills (mo)** — effective monthly bills (max of budget vs. linked expenses this month)
- **Savings** — total balance across all accounts
- **Monthly Net** — Salary − Debt − Bills − unlinked expenses (updates live when you add expenses)

**Sections:**
- **Salary Sources** — each salary has source, bank, amount. Supports **versioning**: click **Change** to record a raise/pay cut with an effective date. Prior months stay unchanged.
- **Debts** — name, monthly payment, remaining months, category. Sort by date added / name / amount / months left.
- **Monthly Bills** — recurring bills (rent, electricity, internet). Two edit modes:
  - **Edit** — fix typos in name/category (affects all months)
  - **Change** — record a new amount from a given date (preserves history)
  - Sort by date added / name / amount
- **Savings** — bank + category per account. **Transaction-based balances** (see below).
- **Adhoc Bills & Expenses** — one-off purchases with date + category. Can be **linked to a Monthly Bill** to prevent double-counting (e.g. groceries count against your "Food Budget" bill until you exceed it).

### 📅 Monthly & Forecast
Audit any specific month + see what's coming.

**Month picker** at top (year + month dropdowns).

**Monthly summary cards:**
- Net Salary · Debt · Bills · Expenses · **Remaining** (color-coded: green if positive, red if negative)

**Bills — Budget vs. Linked Spend panel:**
Shows each bill's budget, how much linked spending it covered, and whether you went over. Over-budget bills get a red badge. Unlinked adhoc expenses appear as an extra line "added on top".

**Expenses for the month** + **By Category breakdown** (with proportional bars).

**Debt Timeline** 🎯
- Horizontal Gantt-style bars, one per debt, colored by a rotating gradient palette
- Each bar's width is scaled to months remaining
- Shows payoff date as a pill at the end of each bar
- Short bars (< 30%) move their labels outside the bar so nothing overflows
- "Now" pulse on the left, "Last payoff" label on the right
- Animates in with a staggered grow-in on load

**Forecast table** 📈
- Rolling N months (pick 6 / 12 / 24 / 36)
- Columns: Month · Salary · Debt · Bills · Net · **Total Savings** · Growth bar
- **Time-aware:** uses whatever salary/bill versions are active for each future month
- **Starts from your current total savings balance** (shown above the table) and compounds net monthly savings
- **Debt payoff milestones** callout — green card listing months where one or more debts end ("3 debts end in Nov 2027 — monthly net rises to ₱75,000")

### 📊 Insights
Composition-focused view with donut charts.

**5 donut charts:**
1. **Salary Sources** — where income comes from
2. **Monthly Debt** — each debt's share of monthly payments
3. **Monthly Bills** — recurring bill composition
4. **Savings by Bank** — balance distribution
5. **This Month's Expenses** — by category

Each donut:
- Total in the center + item count
- Clean legend with amount and percentage per slice
- 12-color rotating slice palette
- Staggered fade-in on load, hover highlighting

---

## 💰 Savings transactions

Savings are **transaction-based**, not single balances.

**Per account, you can:**
- **+ Deposit** — inline form (amount + date + optional note)
- **− Withdraw** — same
- **History** — expand to see all transactions in reverse-chronological order, with icon per type (+ deposit, − withdrawal, ↔ transfer). Each has a tiny delete button.
- **Edit** — change bank name or category only (balance is managed via transactions)
- **Remove** — delete account and all its transactions

### 🔄 Transfer between banks
Dedicated **Transfer** button in the Savings section header:
- Pick source (From) and destination (To) accounts
- Amount, date, optional note
- Creates two linked transactions atomically (sharing a `transferGroupId`): withdrawal from source + deposit to destination
- Deleting one side of a transfer deletes the other automatically
- Auto-generated note if blank (e.g. "Transfer to BDO · Investment")

---

## 📅 Time-aware audit trail

Salary and Monthly Bills use **effective-date versioning** so historical months are never broken:
- Each record has `effectiveFrom` and `effectiveTo` dates
- The **Change** button creates a new version — old record is "closed" (its `effectiveTo` set to the day before), new record becomes active from the effective date forward
- Past months read the version that was active at that time
- Future months (in the forecast) automatically reflect a scheduled change
- Removing a salary or bill **soft-deletes** it: sets `effectiveTo = yesterday`, so it disappears from today's dashboard but still appears in every prior month's view

---

## 🧩 Smart expense linking

Adhoc expenses can be linked to a monthly bill. For example:
- Monthly bill "Food Budget" = ₱8,000
- Adhoc expense "Grocery run" = ₱300, linked to "Food Budget"

The Monthly page uses `max(budget, sum_of_linked)` instead of adding the expense on top:
- ₱300 linked → bill still counts as ₱8,000 (budget wasn't exceeded)
- ₱9,500 linked → bill counts as ₱9,500 (over-budget flagged)

No more double-counting. Unlinked expenses still subtract on top.

---

## 🔍 Sorting

Both the Debts and Monthly Bills sections have a small dropdown + arrow toggle:
- **Date added** (default, newest first)
- **Name** (A-Z)
- **Amount** (biggest first by default)
- **Remaining months** (debts only)

Independent per section.

---

## 🎞️ UI animations

Subtle, consistent motion throughout:
- Cards fade-in-up on route change, staggered across KPIs
- Donut charts animate slices in sequence
- Debt timeline bars grow from 0 width
- Buttons lift + add shadow on hover, press down on click
- Primary buttons glow with accent-colored shadows
- Theme toggle crossfades smoothly
- Respects `prefers-reduced-motion` for accessibility

---

## 🛠️ Tech stack

| Layer | Tech |
|-------|------|
| Frontend | Angular 17 (standalone components), Tailwind CSS, Inter font, SVG for charts |
| Backend | Spring Boot 3, Java 17, Spring Data JPA, validation |
| Database | PostgreSQL 16 |
| Orchestration | Docker Compose |
| API docs | Swagger UI at http://localhost:8081/swagger-ui.html |

---

## 🚀 Running

```bash
docker compose up --build       # first run / after code changes
docker compose up               # subsequent runs
docker compose down             # stop everything
docker compose down -v          # also wipe the Postgres volume (nuclear reset)
```

Hit http://localhost:4201 and start adding data. Hibernate creates the tables automatically on first run.
