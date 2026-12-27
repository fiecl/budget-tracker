import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api.service';
import { Debt, Salary, Saving, Summary, Expense, MonthlyBill, SortKey, SavingTransaction, TransactionType, Category } from '../models/models';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent],
  templateUrl: './dashboard.component.html',
})
export class DashboardComponent implements OnInit {
  salaries = signal<Salary[]>([]);
  debts = signal<Debt[]>([]);
  savings = signal<Saving[]>([]);
  expenses = signal<Expense[]>([]);
  bills = signal<MonthlyBill[]>([]);
  summary = signal<Summary | null>(null);

  todayISO = new Date().toISOString().slice(0, 10);

  newSalary: Salary = { source: '', amount: 0, bankName: '' };
  newDebt: Debt = { name: '', amount: 0, remainingMonths: 1, category: '' };
  newSaving: Saving = { bankName: '', category: '', amount: 0 };
  newExpense: Expense = { name: '', amount: 0, category: '', expenseDate: this.todayISO, monthlyBillId: null, debtId: null, savingId: null };
  newBill: MonthlyBill = { name: '', amount: 0, category: '' };

  editingBillId = signal<number | null>(null);
  editBillDraft: MonthlyBill = { name: '', amount: 0, category: '' };

  editingSavingId = signal<number | null>(null);
  editSavingDraft: Saving = { bankName: '', category: '', amount: 0 };

  // Versioning state — "Change amount" flow (preserves history)
  versioningSalaryId = signal<number | null>(null);
  versioningBillId = signal<number | null>(null);
  todayMonthISO = new Date().toISOString().slice(0, 7) + '-01';
  versionDraft = { amount: 0, effectiveFrom: this.todayMonthISO };

  // --- Savings transactions ---
  txnOpenId = signal<number | null>(null);           // which saving has its tx panel open
  txnMode = signal<'deposit' | 'withdraw' | 'history' | null>(null);
  txnDraft = { amount: 0, date: this.todayISO, note: '' };
  txnHistory = signal<Record<number, SavingTransaction[]>>({}); // cache keyed by savingId

  // --- Tabular view toggle ---
  showTable = signal(false);

  // --- Confirm dialog state ---
  confirmOpen = signal(false);
  confirmTitle = signal('');
  confirmMessage = signal('');
  confirmLabel = signal('Delete');
  private pendingAction: (() => void) | null = null;

  askConfirm(title: string, message: string, action: () => void, confirmLabel = 'Delete') {
    this.confirmTitle.set(title);
    this.confirmMessage.set(message);
    this.confirmLabel.set(confirmLabel);
    this.pendingAction = action;
    this.confirmOpen.set(true);
  }
  onConfirmYes() {
    const act = this.pendingAction;
    this.confirmOpen.set(false);
    this.pendingAction = null;
    if (act) act();
  }
  onConfirmNo() {
    this.confirmOpen.set(false);
    this.pendingAction = null;
  }

  // --- Transfer ---
  transferOpen = signal(false);
  transferDraft: { fromSavingId: number | null; toSavingId: number | null; amount: number; transactionDate: string; note: string } =
    { fromSavingId: null, toSavingId: null, amount: 0, transactionDate: this.todayISO, note: '' };

  loading = signal(false);
  error = signal<string | null>(null);

  // Category lists are now sourced from the backend (per-user, managed in Settings)
  categoriesAll = signal<Category[]>([]);
  debtCategories = computed(() => this.categoriesAll().filter(c => c.type === 'DEBT').map(c => c.name));
  savingCategories = computed(() => this.categoriesAll().filter(c => c.type === 'SAVING').map(c => c.name));
  expenseCategories = computed(() => this.categoriesAll().filter(c => c.type === 'EXPENSE').map(c => c.name));
  billCategories = computed(() => this.categoriesAll().filter(c => c.type === 'BILL').map(c => c.name));

  // Sort controls
  debtSort = signal<SortKey>('created');
  debtSortDir = signal<'asc' | 'desc'>('desc');
  billSort = signal<SortKey>('created');
  billSortDir = signal<'asc' | 'desc'>('desc');

  sortedDebts = computed(() => this.applySort(this.debts(), this.debtSort(), this.debtSortDir()));
  sortedBills = computed(() => this.applySort(this.activeBills(), this.billSort(), this.billSortDir()));

  private applySort<T extends { name?: string; amount?: number; createdAt?: string; id?: number; remainingMonths?: number }>(
    items: T[], key: SortKey, dir: 'asc' | 'desc'
  ): T[] {
    const copy = [...items];
    copy.sort((a, b) => {
      let cmp = 0;
      switch (key) {
        case 'name':
          cmp = (a.name ?? '').localeCompare(b.name ?? '');
          break;
        case 'amount':
          cmp = (a.amount ?? 0) - (b.amount ?? 0);
          break;
        case 'remainingMonths':
          cmp = (a.remainingMonths ?? 0) - (b.remainingMonths ?? 0);
          break;
        case 'created':
        default:
          // Fall back to id if createdAt missing (older records)
          const aT = a.createdAt ? Date.parse(a.createdAt) : (a.id ?? 0);
          const bT = b.createdAt ? Date.parse(b.createdAt) : (b.id ?? 0);
          cmp = aT - bT;
      }
      return dir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }

  // Only currently-active salary and bill records (effectiveTo in future or null)
  private isActive(r: { effectiveTo?: string | null }): boolean {
    if (!r.effectiveTo) return true;
    return Date.parse(r.effectiveTo) >= Date.now();
  }
  activeSalaries = computed(() => this.salaries().filter(s => this.isActive(s)));
  activeBills = computed(() => this.bills().filter(b => this.isActive(b)));
  /** Only debts that are still being paid: remainingMonths > 0 (end date in the future). */
  activeDebts = computed(() => this.debts().filter(d => (d.remainingMonths ?? 0) > 0));

  savingsByBankArray = computed(() => {
    const s = this.summary();
    if (!s?.savingsByBank) return [];
    return Object.entries(s.savingsByBank).map(([bank, amount]) => ({ bank, amount }));
  });

  totalBills = computed(() => this.activeBills().reduce((sum, b) => sum + (b.amount || 0), 0));

  constructor(private api: ApiService) {}

  ngOnInit() { this.refresh(); }

  refresh() {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      salaries: this.api.getSalaries(),
      debts: this.api.getDebts(),
      savings: this.api.getSavings(),
      expenses: this.api.getExpenses(),
      bills: this.api.getMonthlyBills(),
      summary: this.api.getSummary(),
      categories: this.api.getCategories(),
    }).subscribe({
      next: (r) => {
        this.salaries.set(r.salaries);
        this.debts.set(r.debts);
        this.savings.set(r.savings);
        this.expenses.set(r.expenses);
        this.bills.set(r.bills);
        this.summary.set(r.summary);
        this.categoriesAll.set(r.categories);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set('Could not reach the backend. Make sure it is running on :8081.');
        this.loading.set(false);
        console.error(e);
      },
    });
  }

  monthlyFor(d: Debt): number {
    if (!d.remainingMonths || d.remainingMonths <= 0) return 0;
    return d.amount;
  }
  totalFor(d: Debt): number {
    if (!d.remainingMonths || d.remainingMonths <= 0) return 0;
    return d.amount * d.remainingMonths;
  }

  addSalary() {
    if (!this.newSalary.source || this.newSalary.amount <= 0) return;
    this.api.createSalary({ ...this.newSalary }).subscribe(() => {
      this.newSalary = { source: '', amount: 0, bankName: '' };
      this.refresh();
    });
  }

  addDebt() {
    if (!this.newDebt.name || this.newDebt.amount <= 0 || this.newDebt.remainingMonths <= 0) return;
    this.api.createDebt({ ...this.newDebt }).subscribe(() => {
      this.newDebt = { name: '', amount: 0, remainingMonths: 1, category: '' };
      this.refresh();
    });
  }

  addSaving() {
    if (!this.newSaving.bankName || !this.newSaving.category || this.newSaving.amount <= 0) return;
    this.api.createSaving({ ...this.newSaving }).subscribe(() => {
      this.newSaving = { bankName: '', category: '', amount: 0 };
      this.refresh();
    });
  }

  addExpense() {
    if (!this.newExpense.name || !this.newExpense.category || this.newExpense.amount <= 0) return;
    const payload = { ...this.newExpense };
    // Treat empty / 0 as null (unlinked)
    if (!payload.monthlyBillId) payload.monthlyBillId = null;
    this.api.createExpense(payload).subscribe(() => {
      this.newExpense = { name: '', amount: 0, category: '', expenseDate: this.todayISO, monthlyBillId: null, debtId: null, savingId: null };
      this.refresh();
    });
  }

  billNameFor(id: number | null | undefined): string | null {
    if (id == null) return null;
    const b = this.bills().find(bb => bb.id === id);
    return b?.name ?? null;
  }

  savingNameFor(id: number | null | undefined): string | null {
    if (id == null) return null;
    const s = this.savings().find(ss => ss.id === id);
    return s ? `${s.bankName} · ${s.category}` : null;
  }

  debtNameFor(id: number | null | undefined): string | null {
    if (id == null) return null;
    const d = this.debts().find(dd => dd.id === id);
    return d?.name ?? null;
  }

  /** When user picks a debt, clear monthlyBillId (they're mutually exclusive). */
  onExpenseDebtChange() {
    if (this.newExpense.debtId != null) this.newExpense.monthlyBillId = null;
  }
  onExpenseBillChange() {
    if (this.newExpense.monthlyBillId != null) this.newExpense.debtId = null;
  }

  addBill() {
    if (!this.newBill.name || !this.newBill.category || this.newBill.amount <= 0) return;
    this.api.createMonthlyBill({ ...this.newBill }).subscribe(() => {
      this.newBill = { name: '', amount: 0, category: '' };
      this.refresh();
    });
  }

  startEditBill(b: MonthlyBill) {
    if (b.id == null) return;
    this.editingBillId.set(b.id);
    this.editBillDraft = { ...b };
  }
  cancelEditBill() {
    this.editingBillId.set(null);
  }
  saveEditBill() {
    const id = this.editingBillId();
    if (id == null) return;
    if (!this.editBillDraft.name || !this.editBillDraft.category || this.editBillDraft.amount < 0) return;
    this.api.updateMonthlyBill(id, { ...this.editBillDraft }).subscribe(() => {
      this.editingBillId.set(null);
      this.refresh();
    });
  }

  startEditSaving(s: Saving) {
    if (s.id == null) return;
    this.editingSavingId.set(s.id);
    this.editSavingDraft = { ...s };
  }
  cancelEditSaving() {
    this.editingSavingId.set(null);
  }
  saveEditSaving() {
    const id = this.editingSavingId();
    if (id == null) return;
    if (!this.editSavingDraft.bankName || !this.editSavingDraft.category || this.editSavingDraft.amount < 0) return;
    this.api.updateSaving(id, { ...this.editSavingDraft }).subscribe(() => {
      this.editingSavingId.set(null);
      this.refresh();
    });
  }

  // --- Versioning: Salary ---
  startVersionSalary(s: Salary) {
    if (s.id == null) return;
    this.versioningSalaryId.set(s.id);
    this.versionDraft = { amount: s.amount, effectiveFrom: this.todayMonthISO };
  }
  cancelVersionSalary() { this.versioningSalaryId.set(null); }
  saveVersionSalary() {
    const id = this.versioningSalaryId();
    if (id == null || this.versionDraft.amount < 0) return;
    this.error.set(null);
    this.api.createSalaryVersion(id, this.versionDraft.amount, this.versionDraft.effectiveFrom).subscribe({
      next: () => {
        this.versioningSalaryId.set(null);
        this.refresh();
      },
      error: (e) => {
        console.error('Failed to save salary version', e);
        const msg = e?.error?.error || e?.error?.message || 'Could not save the salary change. Please try again.';
        this.error.set(msg);
      },
    });
  }

  // --- Versioning: Bill ---
  startVersionBill(b: MonthlyBill) {
    if (b.id == null) return;
    this.versioningBillId.set(b.id);
    this.versionDraft = { amount: b.amount, effectiveFrom: this.todayMonthISO };
  }
  cancelVersionBill() { this.versioningBillId.set(null); }
  saveVersionBill() {
    const id = this.versioningBillId();
    if (id == null || this.versionDraft.amount < 0) return;
    this.error.set(null);
    this.api.createBillVersion(id, this.versionDraft.amount, this.versionDraft.effectiveFrom).subscribe({
      next: () => {
        this.versioningBillId.set(null);
        this.refresh();
      },
      error: (e) => {
        console.error('Failed to save bill version', e);
        const msg = e?.error?.error || e?.error?.message || 'Could not save the bill change. Please try again.';
        this.error.set(msg);
      },
    });
  }

  // Formats an ISO date like "2026-04-01" to "Apr 2026"
  effectiveLabel(iso: string | null | undefined): string {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleString(undefined, { month: 'short', year: 'numeric' });
  }

  // For a debt's endDate (first month no longer active), show "ends Apr 2028"
  debtEndLabel(iso: string | null | undefined): string {
    if (!iso) return '';
    // endDate is first of the month AFTER the last active month, so step back 1 day to get last active
    const d = new Date(iso);
    d.setDate(d.getDate() - 1);
    return d.toLocaleString(undefined, { month: 'short', year: 'numeric' });
  }

  // --- Savings transactions ---
  openDeposit(s: Saving) {
    if (s.id == null) return;
    this.txnOpenId.set(s.id);
    this.txnMode.set('deposit');
    this.txnDraft = { amount: 0, date: this.todayISO, note: '' };
  }
  openWithdraw(s: Saving) {
    if (s.id == null) return;
    this.txnOpenId.set(s.id);
    this.txnMode.set('withdraw');
    this.txnDraft = { amount: 0, date: this.todayISO, note: '' };
  }
  openHistory(s: Saving) {
    if (s.id == null) return;
    if (this.txnOpenId() === s.id && this.txnMode() === 'history') {
      this.closeTxnPanel();
      return;
    }
    this.txnOpenId.set(s.id);
    this.txnMode.set('history');
    this.api.getSavingTransactions(s.id).subscribe(txns => {
      this.txnHistory.update(h => ({ ...h, [s.id!]: txns }));
    });
  }
  closeTxnPanel() {
    this.txnOpenId.set(null);
    this.txnMode.set(null);
  }
  saveTxn() {
    const id = this.txnOpenId();
    const mode = this.txnMode();
    if (id == null || (mode !== 'deposit' && mode !== 'withdraw')) return;
    if (this.txnDraft.amount <= 0) {
      this.error.set('Amount must be greater than zero.');
      return;
    }
    const payload: Partial<SavingTransaction> = {
      type: mode === 'deposit' ? 'DEPOSIT' : 'WITHDRAWAL',
      amount: this.txnDraft.amount,
      transactionDate: this.txnDraft.date,
      note: this.txnDraft.note || null,
    };
    this.error.set(null);
    this.api.createSavingTransaction(id, payload).subscribe({
      next: () => {
        this.closeTxnPanel();
        this.refresh();
      },
      error: (e) => {
        console.error('Failed to save transaction', e);
        const msg = e?.error?.error || e?.error?.message || `Could not save ${mode}. Please try again.`;
        this.error.set(msg);
      },
    });
  }
  deleteTxn(txn: SavingTransaction) {
    if (txn.id == null) return;
    const isTransfer = !!txn.transferGroupId;
    const title = isTransfer ? 'Delete transfer?' : 'Delete transaction?';
    const message = isTransfer
      ? `This is part of a transfer — both sides (withdrawal + deposit) will be removed.`
      : `This ${txn.type === 'DEPOSIT' ? 'deposit' : 'withdrawal'} of ${this.formatMoney(txn.amount)} will be permanently removed and the balance will adjust accordingly.`;
    this.askConfirm(title, message, () => {
      this.api.deleteSavingTransaction(txn.id!).subscribe(() => {
        const sid = this.txnOpenId();
        if (sid != null) {
          this.api.getSavingTransactions(sid).subscribe(txns => {
            this.txnHistory.update(h => ({ ...h, [sid]: txns }));
          });
        }
        this.refresh();
      });
    });
  }

  // --- Transfer ---
  openTransfer() {
    this.transferDraft = { fromSavingId: null, toSavingId: null, amount: 0, transactionDate: this.todayISO, note: '' };
    this.transferOpen.set(true);
  }
  closeTransfer() { this.transferOpen.set(false); }
  saveTransfer() {
    const d = this.transferDraft;
    if (d.fromSavingId == null || d.toSavingId == null) return;
    if (d.fromSavingId === d.toSavingId) return;
    if (d.amount <= 0) return;
    this.api.transferBetweenSavings({
      fromSavingId: d.fromSavingId,
      toSavingId: d.toSavingId,
      amount: d.amount,
      transactionDate: d.transactionDate,
      note: d.note || undefined,
    }).subscribe(() => {
      this.transferOpen.set(false);
      this.refresh();
    });
  }
  savingLabel(id: number | null | undefined): string {
    if (id == null) return '';
    const s = this.savings().find(x => x.id === id);
    return s ? `${s.bankName} · ${s.category}` : '';
  }

  /** Shared delete helper: wraps API delete with error surfacing. */
  private doDelete(label: string, delete$: import('rxjs').Observable<void>) {
    this.error.set(null);
    delete$.subscribe({
      next: () => this.refresh(),
      error: (e) => {
        console.error(`Failed to delete ${label}`, e);
        const msg = e?.error?.error || e?.error?.message || `Could not delete ${label}. Please try again.`;
        this.error.set(msg);
      },
    });
  }

  removeSalary(s: Salary) {
    this.askConfirm(
      'Remove salary source?',
      `"${s.source}" will be permanently removed from every month, including history. This can't be undone.`,
      () => { if (s.id != null) this.doDelete(`salary "${s.source}"`, this.api.deleteSalary(s.id)); }
    );
  }
  removeDebt(d: Debt) {
    this.askConfirm(
      'Remove debt?',
      `"${d.name}" will be permanently removed, and any linked adhoc expenses will be unlinked (they'll stay as plain expenses). This can't be undone.`,
      () => { if (d.id != null) this.doDelete(`debt "${d.name}"`, this.api.deleteDebt(d.id)); }
    );
  }
  removeSaving(s: Saving) {
    this.askConfirm(
      'Remove savings account?',
      `"${s.bankName} · ${s.category}" will be permanently removed along with ALL its transactions. This can't be undone.`,
      () => { if (s.id != null) this.doDelete(`savings account "${s.bankName}"`, this.api.deleteSaving(s.id)); }
    );
  }
  removeExpense(e: Expense) {
    this.askConfirm(
      'Remove expense?',
      `"${e.name}" will be permanently removed.`,
      () => { if (e.id != null) this.doDelete(`expense "${e.name}"`, this.api.deleteExpense(e.id)); }
    );
  }
  removeBill(b: MonthlyBill) {
    this.askConfirm(
      'Remove monthly bill?',
      `"${b.name}" will be permanently removed from every month, and any linked adhoc expenses will be unlinked (they'll stay as plain expenses). This can't be undone.`,
      () => { if (b.id != null) this.doDelete(`bill "${b.name}"`, this.api.deleteMonthlyBill(b.id)); }
    );
  }

  formatMoney(n: number | null | undefined): string {
    const v = Number(n ?? 0);
    return v.toLocaleString(undefined, { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 });
  }

  trackById(_: number, item: { id?: number }) { return item.id ?? _; }
}
