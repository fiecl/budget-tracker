export interface Debt {
  id?: number;
  name: string;
  amount: number;
  remainingMonths: number;        // live value computed on backend from endDate vs today
  category: string;
  createdAt?: string;
  endDate?: string | null;        // ISO yyyy-mm-dd, start of first month debt is no longer active
}

export interface Salary {
  id?: number;
  source: string;
  amount: number;
  bankName?: string;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
}

export interface Saving {
  id?: number;
  bankName: string;
  category: string;
  amount: number; // computed balance (deposits − withdrawals)
}

export type TransactionType = 'DEPOSIT' | 'WITHDRAWAL';

export interface SavingTransaction {
  id?: number;
  savingId: number;
  type: TransactionType;
  amount: number;
  transactionDate: string; // ISO yyyy-mm-dd
  note?: string | null;
  transferGroupId?: string | null;
  sourceExpenseId?: number | null; // set when auto-created from an adhoc expense
  createdAt?: string;
}

export interface TransferRequest {
  fromSavingId: number;
  toSavingId: number;
  amount: number;
  transactionDate?: string;
  note?: string;
}

export interface Expense {
  id?: number;
  name: string;
  amount: number;
  category: string;
  expenseDate: string;
  monthlyBillId?: number | null;
  /** Optional: Debt this expense is a payment against. Prevents double-counting with the planned monthly payment. Mutually exclusive with monthlyBillId. */
  debtId?: number | null;
  /** Optional: Savings bank this expense is deducted from. Auto-creates a Withdrawal. */
  savingId?: number | null;
  /** Internal: id of the auto-created linked transaction (if any). */
  linkedTransactionId?: number | null;
}

export interface MonthlyBill {
  id?: number;
  name: string;
  amount: number;
  category: string;
  createdAt?: string;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
}

export interface Summary {
  totalSalaries: number;
  totalMonthlyDebt: number;
  totalMonthlyBills: number;
  plannedMonthlyBills: number;
  unlinkedExpenses: number;
  totalSavings: number;
  monthlyNetSavings: number;
  savingsByBank: Record<string, number>;
}

export interface BillBreakdownRow {
  billId: number;
  billName: string;
  category: string;
  budget: number;
  linkedSpent: number;
  effective: number;
  overBudget: boolean;
}

export interface DebtBreakdownRow {
  debtId: number;
  debtName: string;
  category: string;
  budget: number;
  linkedSpent: number;
  effective: number;
  overBudget: boolean;
}

export interface MonthlySummary {
  year: number;
  month: number;
  totalSalaries: number;
  totalMonthlyDebt: number;        // effective (max of planned vs. linked spend)
  plannedMonthlyDebt?: number;     // sum of planned debt payments
  totalMonthlyBills: number;
  plannedMonthlyBills: number;
  unlinkedExpenses: number;
  totalExpenses: number;
  remaining: number;
  expenses: Expense[];
  expensesByCategory: Record<string, number>;
  billBreakdown: BillBreakdownRow[];
  debtBreakdown?: DebtBreakdownRow[];
}

export interface ForecastEntry {
  yearMonth: string;
  label: string;
  salaries: number;
  debtPayment: number;
  bills: number;
  activeDebts: number;
  monthlyNet: number;
  cumulativeSavings: number;
  projectedTotalSavings: number;
}

export interface ForecastResponse {
  startingSavings: number;
  entries: ForecastEntry[];
}

export type SortKey = 'name' | 'amount' | 'created' | 'remainingMonths';

export type CategoryType = 'EXPENSE' | 'BILL' | 'DEBT' | 'SAVING';

export interface Category {
  id?: number;
  type: CategoryType;
  name: string;
  createdAt?: string;
}
