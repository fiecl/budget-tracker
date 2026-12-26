# Budget Tracker — Features

A personal finance tracker you host yourself, with full multi-user authentication, isolated data per user, and a growing set of UIs for tracking salary, debt, savings, bills, and expenses.

**Open the app:** http://localhost:4201 after `docker compose up`.

---

## 🔒 Authentication

- **Register** or **sign in** from a dedicated `/login` page before any data can be accessed
- **JWT-based**, stateless — token is stored in `localStorage` and attached to every API request via an HTTP interceptor
- **Auto-logout on 401** — the interceptor clears the session and redirects to login if the server rejects a request
- **Password rules are lenient** — any non-empty password is accepted (BCrypt-hashed on the server)
- **Per-user data isolation** — every entity carries a `user_id`; backend queries are user-scoped so one account can't see another's data
- **30-day token lifetime** (configurable via `APP_JWT_TTL` env var)
- **Default seed user**: `sakitenma` / `sakitenma` — created on first boot, and any pre-existing data in the volume is auto-assigned to this user by `DataOwnershipMigration`
- **User menu** in the top bar: shows your username, a link to Settings (Manage Categories), and Sign out

---

## 🎨 Theme & personalization

- **Dark & light mode** — toggle in the top-right. Respects your OS preference on first visit, saved to localStorage after.
- **9 pastel accent colors** — palette picker next to the dark-mode toggle:
  Mint · Sky · Lavender · Pink · Peach · Sage · Coral · Butter · Periwinkle. Choice persists per browser.
- All colors re-tint buttons, gradients, links, focus rings, shadows via CSS variables.

---

## 📊 Five pages (top nav)

### 🏠 Dashboard
At-a-glance overview + add/edit all your records.

**KPI row (top):**
- **Net Salary** — total of currently-active salary sources
- **Debt (mo)** — total monthly debt payments
- **Bills (mo)** — effective monthly bills (max of budget vs. linked expenses this month)
- **Savings** — total balance across all accounts
- **Monthly Net** — Salary − Debt − Bills − unlinked expenses

**Sections (each with add + list):**
- **Salary Sources** — source, bank, amount. Supports **versioning**: click **Change** to record a raise/pay cut with an effective date. Prior months stay unchanged.
- **Debts** — name, monthly payment, remaining months, category. Sort by date added / name / amount / months left. Live-decrementing "months left" based on `endDate`.
- **Monthly Bills** — recurring bills (rent, electricity, internet). Two edit modes:
  - **Edit** — fix typos in name/category (affects all months)
  - **Change** — record a new amount from a given date (preserves history)
  - Sort by date added / name / amount
- **Savings** — bank + category per account, with transaction-based balances. Expand any account to see its history and record deposits/withdrawals inline. See **💰 Savings transactions** below.
- **Adhoc Bills & Expenses** — one-off purchases with date + category. Can be:
  - **Linked to a Monthly Bill** — prevents double-counting (e.g. groceries count against your "Food Budget" bill until you exceed it)
  - **Linked to a Savings bank** — auto-creates a matching Withdrawal so Total Savings reflects the real balance

**Collapsible Tabular View** at the bottom — one dense scan-friendly table per section (Salary Sources · Debts · Monthly Bills · Savings · Adhoc Expenses).

**Every destructive action** is guarded by a **Confirm dialog** with ESC-to-cancel.

---

### 📅 Weekly
Dedicated page for tracking adhoc expenses by week + hitting a spending target.

**Week picker** — ← / → arrows to navigate week by week, "Jump to this week" button, labeled "Dec 22 – 28, 2026" etc.

**Weekly target** — click **Edit** to set/update; stored per-user on the backend.

**Progress bar** for the current week:
- Green gradient when under budget, rose gradient when over
- Pill below shows "💰 Under by ₱X" or "⚠ Over by ₱X" (with pulse animation if over)

**Historical trend chart** (SVG, no libraries):
- Last 4 / 8 / 12 weeks (selector)
- Each week = one bar; **green if under budget, red if over**
- **Dashed target line** overlaid across all bars
- Hover any bar → tooltip with full week details
- Subtitle: "🎯 **5** of last 8 weeks under budget"
- HTML overlay for the "🎯 Target" label so it stays crisp at any width

**Expense form** for the selected week — same data model as Dashboard adhoc expenses (fully bidirectional). Includes bill-link and savings-link dropdowns.

**Collapsible Tabular View** at the bottom:
- Current week's expenses (sortable, with Total row)
- Last N weeks target-vs-actual summary table with ✓ Under / ⚠ Over status pills and a success-rate footer

---

### 📅 Monthly & Forecast
Audit any specific month + see what's coming.

**Month picker** at top (year + month dropdowns).

**Monthly summary cards:**
- Net Salary · Debt · Bills · Expenses · **Remaining** (color-coded: green if positive, red if negative)

**Bills — Budget vs. Linked Spend panel:**
Shows each bill's budget, how much linked spending it covered, and whether you went over. Over-budget bills get a red badge. Unlinked adhoc expenses appear as an extra line "added on top".

**Expenses for the month** + **By Category breakdown** (with proportional bars).

Expense form includes the same bill-link + savings-link dropdowns as Dashboard and Weekly, now with aligned inputs (dropdowns bottom-align regardless of label length) and a wider Date picker.

**Debt Timeline** 🎯
- Horizontal Gantt-style bars, one per debt, colored by a rotating gradient palette
- Each bar's width is scaled to months remaining
- Shows payoff date as a pill at the end of each bar
- Short bars (< 30%) move their labels outside the bar
- "Now" pulse on the left, "Last payoff" label on the right
- Animates in with a staggered grow-in on load

**Forecast table** 📈
- Rolling N months (pick 6 / 12 / 24 / 36)
- Columns: Month · Salary · Debt · Bills · Net · **Total Savings** · Growth bar
- **Time-aware:** uses whatever salary/bill versions are active for each future month
- **Starts from your current total savings balance** (shown above the table)
- Current month shows the **starting** balance; future months compound net monthly savings
- **Debt payoff milestones** callout — green card listing months where one or more debts end ("3 debts end in Nov 2027 — monthly net rises to ₱75,000")

---

### 💸 Transactions
Dedicated page listing every deposit, withdrawal, and transfer across all your savings accounts.

**Three stat tiles** at top:
- 💰 Total deposits (emerald)
- 💸 Total withdrawals (rose)
- 📈 Net change (emerald if positive, rose if negative)

**Four filters** (any combo):
- Type: All / Deposits / Withdrawals / Transfers
- Account: All or a specific savings bank
- From / To date

**Grouped by date** with sticky date headers. Each row shows:
- Color-coded icon (↑ green deposit / ↓ red withdrawal / 🔄 indigo transfer)
- Note (bold) + pill: "🔄 Transfer" if part of a transfer pair, "🧾 From expense" if auto-created from an adhoc expense
- Account name + category
- Signed amount (+ green / − red)
- Delete button with context-aware confirm messages:
  - Expense-linked withdrawals: warn that deleting only removes the bank side
  - Transfers: warn both sides will be deleted
  - Standalone: plain confirm

---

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

## ⚙️ Settings — Manage Categories

Reached via the user menu dropdown (click your username in the top-right).

**Four sections** — Expenses · Monthly Bills · Debts · Savings — each with:
- Current categories shown as color-matched pills
- Add a new one (input + button, or press Enter)
- Click ✎ on a pill → inline rename (Enter to save, Esc to cancel)
- Click ✕ → confirm dialog; deleting only removes the autocomplete option — existing records keep their label
- Category count badge per section
- Duplicate-name guard (case-insensitive, per-type)

**Defaults** seeded on every new account (including sakitenma on first boot):

| Type | Starter categories |
|---|---|
| EXPENSE | Food · Groceries · Transport · Utilities · Entertainment · Shopping · Health · Other |
| BILL | Utilities · Subscription · Internet · Phone · Rent · Insurance · Streaming · Other |
| DEBT | Credit Card · Personal Loan · Mortgage · Auto Loan · Student Loan · Family · Other |
| SAVING | Emergency Fund · Investment · Short-term · Long-term · Retirement · Travel · Other |

Changes take effect immediately — no rebuild needed — and all dropdowns across the app re-render from the backend.

---

## 💰 Savings transactions

Savings balances are **computed from transactions**, never stored directly.

**Per account, you can:**
- **+ Deposit** — inline form (amount + date + optional note)
- **− Withdraw** — same
- **History** — expand to see all transactions in reverse-chronological order, with icon per type (+ deposit, − withdrawal, 🔄 transfer). Each has a tiny delete button.
- **Edit** — change bank name or category only (balance is managed via transactions)
- **Remove** — delete account and all its transactions

### 🔄 Transfer between banks
Dedicated **Transfer** button in the Savings section header:
- Pick source (From) and destination (To) accounts
- Amount, date, optional note
- Creates two linked transactions atomically (sharing a `transferGroupId`): withdrawal from source + deposit to destination
- Deleting one side of a transfer deletes the other automatically
- Auto-generated note if blank (e.g. "Transfer to BDO · Investment")

### 🧾 Expense-linked withdrawals
When you add an adhoc expense and pick a Savings bank in **"Deduct from savings"**, the backend:
1. Saves the expense
2. Auto-creates a matching `WITHDRAWAL` SavingTransaction (note: `"Expense: <expense name>"`, `sourceExpenseId` set to the expense id)
3. Stores the transaction id back on the expense (`linkedTransactionId`) so the two stay in sync

**Auto-sync behavior:**
- Edit the expense (name, amount, date) → the linked Withdrawal updates
- Change the savings bank → old Withdrawal removed, new one created on the new bank
- Unlink (set dropdown to "Don't touch savings") → Withdrawal removed
- Delete the expense → linked Withdrawal deleted
- Delete a Savings account that has linked expenses → those expenses are first unlinked (no dangling references), then the account is removed

The Transaction History page shows "🧾 From expense" on these withdrawals so they're identifiable.

---

## 📅 Time-aware audit trail

Salary and Monthly Bills use **effective-date versioning** so historical months are never broken:
- Each record has `effectiveFrom` and `effectiveTo` dates
- The **Change** button creates a new version — old record is "closed" (its `effectiveTo` set to the day before), new record becomes active from the effective date forward
- Past months read the version that was active at that time
- Future months (in the forecast) automatically reflect a scheduled change

Debts use a **first-active-month / end-date** model:
- `firstActiveMonth` — first day of the first month a payment is due (defaults to the month after the debt is created)
- `endDate` — first day of the first month the debt is no longer active
- `remainingMonths` is live-computed on every read based on today vs. `endDate`

---

## 🧩 Smart expense linking

Adhoc expenses can be linked to:

**1. A Monthly Bill** — prevents double-counting. For example:
- Monthly bill "Food Budget" = ₱8,000
- Adhoc expense "Grocery run" = ₱300, linked to "Food Budget"

The Monthly page uses `max(budget, sum_of_linked)` instead of adding the expense on top:
- ₱300 linked → bill still counts as ₱8,000 (budget wasn't exceeded)
- ₱9,500 linked → bill counts as ₱9,500 (over-budget flagged)

Unlinked expenses still subtract on top of planned bills.

**2. A Savings account** — see **🧾 Expense-linked withdrawals** above.

**Both at once** — e.g. "Internet — Dec payment" linked to Internet bill + deducted from BPI Checking:
- No double-count in Monthly Net (slots into Internet's budget)
- Total Savings drops by the amount (auto-withdrawal)
- Transaction History shows "🧾 From expense · Expense: Internet — Dec payment"

**Visual indicators:** expense lists everywhere show pills:
- 🔗 `BillName` (amber) when linked to a monthly bill
- 💸 `BankName · Category` (indigo) when linked to a savings bank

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
- Weekly target over-budget pill pulse-glows for attention
- Respects `prefers-reduced-motion` for accessibility

---

## 🛡️ Confirm dialogs for every destructive action

A single reusable `<app-confirm-dialog>` component is wired into every delete across Dashboard, Weekly, Monthly, Transactions, and Settings pages. ESC-to-cancel built in. Delete actions with cascade consequences (e.g. deleting a transfer side, a saving with transactions, a bill with linked expenses) spell out what will happen in the dialog body before confirming.

---

## 🛠️ Tech stack

| Layer | Tech |
|-------|------|
| Frontend | Angular 17 (standalone components, signals + computed), Tailwind CSS, SVG for charts, HTTP interceptor for auth |
| Backend | Spring Boot 3, Java 17, Spring Data JPA, Spring Security, JJWT 0.12, validation |
| Database | PostgreSQL 16 (per-user isolation via `user_id` on every entity) |
| Orchestration | Docker Compose (frontend :4201, backend :8081, Postgres :5434) |
| API docs | Swagger UI at http://localhost:8081/swagger-ui.html |
| Auth | JWT (HS256) in `Authorization: Bearer` header, 30-day TTL (configurable) |

---

## 🚀 Running

```bash
docker compose up --build       # first run / after code changes
docker compose up               # subsequent runs
docker compose down             # stop everything
docker compose down -v          # also wipe the Postgres volume (nuclear reset — deletes all users)
```

Hit http://localhost:4201, log in as **sakitenma / sakitenma**, and start managing your budget. Hibernate creates/updates the tables automatically on first run; `UserBootstrap` creates the seed user; `DataOwnershipMigration` adopts any pre-existing data; `CategorySeeder` populates default categories.
