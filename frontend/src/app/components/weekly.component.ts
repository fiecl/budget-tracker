import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api.service';
import { Expense, MonthlyBill, Saving, Category, Debt } from '../models/models';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { forkJoin } from 'rxjs';

interface WeekData {
  weekStart: Date;
  weekEnd: Date;
  label: string;
  actual: number;
  target: number;
  diff: number; // target - actual (positive = under = good)
  overBudget: boolean;
}

@Component({
  selector: 'app-weekly',
  standalone: true,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent],
  templateUrl: './weekly.component.html',
})
export class WeeklyComponent implements OnInit {
  expenses = signal<Expense[]>([]);
  bills = signal<MonthlyBill[]>([]);
  weeklyBudget = signal<number>(0);
  loading = signal(false);
  error = signal<string | null>(null);

  // Week navigation
  selectedWeekStart = signal<Date>(this.getStartOfWeek(new Date()));

  // Target editing
  editingTarget = signal(false);
  targetDraft = 0;

  todayISO = new Date().toISOString().slice(0, 10);
  newExpense: Expense = { name: '', amount: 0, category: '', expenseDate: this.todayISO, monthlyBillId: null, debtId: null, savingId: null };

  savings = signal<Saving[]>([]);
  debts = signal<Debt[]>([]);

  // User-managed categories from the backend
  categoriesAll = signal<Category[]>([]);
  expenseCategories = computed(() => this.categoriesAll().filter(c => c.type === 'EXPENSE').map(c => c.name));

  // Active-only filters for the link dropdowns
  activeBills = computed(() => this.bills().filter(b => !b.effectiveTo || Date.parse(b.effectiveTo) >= Date.now()));
  activeDebts = computed(() => this.debts().filter(d => (d.remainingMonths ?? 0) > 0));

  // Historical horizon
  historyWeeks = signal(8);

  // Collapsible tabular view
  showTable = signal(false);

  Math = Math;

  constructor(private api: ApiService) {}

  ngOnInit() { this.refresh(); }

  refresh() {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      expenses: this.api.getExpenses(),
      bills: this.api.getMonthlyBills(),
      budget: this.api.getWeeklyBudget(),
      savings: this.api.getSavings(),
      debts: this.api.getDebts(),
      categories: this.api.getCategories('EXPENSE'),
    }).subscribe({
      next: r => {
        this.expenses.set(r.expenses);
        this.bills.set(r.bills);
        this.weeklyBudget.set(r.budget.amount);
        this.savings.set(r.savings);
        this.debts.set(r.debts);
        this.categoriesAll.set(r.categories);
        this.loading.set(false);
      },
      error: e => {
        this.error.set('Could not reach the backend. Make sure it is running on :8081.');
        this.loading.set(false);
        console.error(e);
      }
    });
  }

  getStartOfWeek(date: Date): Date {
    const d = new Date(date);
    const day = d.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
    const diff = day === 0 ? -6 : 1 - day; // Monday start
    d.setDate(d.getDate() + diff);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  getEndOfWeek(start: Date): Date {
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return end;
  }

  formatWeekLabel(start: Date): string {
    const end = this.getEndOfWeek(start);
    const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
    const s = start.toLocaleDateString(undefined, opts);
    const e = end.toLocaleDateString(undefined, opts);
    return `${s} – ${e}, ${end.getFullYear()}`;
  }

  prevWeek() {
    const d = new Date(this.selectedWeekStart());
    d.setDate(d.getDate() - 7);
    this.selectedWeekStart.set(d);
  }
  nextWeek() {
    const d = new Date(this.selectedWeekStart());
    d.setDate(d.getDate() + 7);
    this.selectedWeekStart.set(d);
  }
  goToThisWeek() {
    this.selectedWeekStart.set(this.getStartOfWeek(new Date()));
  }

  isCurrentWeek = computed(() => {
    const today = this.getStartOfWeek(new Date());
    return this.selectedWeekStart().getTime() === today.getTime();
  });

  // Expenses within the selected week
  currentWeekExpenses = computed<Expense[]>(() => {
    const start = this.selectedWeekStart();
    const end = this.getEndOfWeek(start);
    return this.expenses()
      .filter(e => {
        const d = new Date(e.expenseDate + 'T00:00:00');
        return d >= start && d <= end;
      })
      .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
  });

  currentWeekActual = computed(() => this.currentWeekExpenses().reduce((s, e) => s + (e.amount || 0), 0));

  currentWeekDiff = computed(() => this.weeklyBudget() - this.currentWeekActual());

  currentWeekPercent = computed(() => {
    const budget = this.weeklyBudget();
    if (budget <= 0) return 0;
    return (this.currentWeekActual() / budget) * 100;
  });

  isOverBudget = computed(() => this.weeklyBudget() > 0 && this.currentWeekActual() > this.weeklyBudget());

  // Last N weeks ending at selected week
  historicalWeeks = computed<WeekData[]>(() => {
    const result: WeekData[] = [];
    const base = this.selectedWeekStart();
    const n = this.historyWeeks();
    const target = this.weeklyBudget();
    for (let i = n - 1; i >= 0; i--) {
      const start = new Date(base);
      start.setDate(start.getDate() - i * 7);
      const end = this.getEndOfWeek(start);
      const actual = this.expenses()
        .filter(e => {
          const d = new Date(e.expenseDate + 'T00:00:00');
          return d >= start && d <= end;
        })
        .reduce((s, e) => s + (e.amount || 0), 0);
      const diff = target - actual;
      result.push({
        weekStart: start,
        weekEnd: end,
        label: `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
        actual,
        target,
        diff,
        overBudget: target > 0 && actual > target,
      });
    }
    return result;
  });

  underBudgetCount = computed(() => this.historicalWeeks().filter(w => !w.overBudget).length);

  // Chart scaling — max of (max actual, target), with 10% headroom
  maxChartValue = computed(() => {
    const weeks = this.historicalWeeks();
    const maxActual = Math.max(...weeks.map(w => w.actual), 0);
    const target = this.weeklyBudget();
    const max = Math.max(maxActual, target, 1);
    return max * 1.15;
  });

  targetLineY = computed(() => {
    const max = this.maxChartValue();
    if (max <= 0) return 200;
    return 200 - (this.weeklyBudget() / max) * 180;
  });

  barY(actual: number): number {
    const max = this.maxChartValue();
    if (max <= 0) return 200;
    return 200 - (actual / max) * 180;
  }

  barHeight(actual: number): number {
    const max = this.maxChartValue();
    if (max <= 0) return 0;
    return (actual / max) * 180;
  }

  barX(i: number): number {
    return (i * 400 / this.historyWeeks()) + 6;
  }

  barWidth(): number {
    return (400 / this.historyWeeks()) - 12;
  }

  // Target editing
  startEditTarget() {
    this.editingTarget.set(true);
    this.targetDraft = this.weeklyBudget();
  }
  cancelEditTarget() { this.editingTarget.set(false); }
  saveTarget() {
    if (this.targetDraft < 0) return;
    this.api.updateWeeklyBudget(this.targetDraft).subscribe(r => {
      this.weeklyBudget.set(r.amount);
      this.editingTarget.set(false);
    });
  }

  addExpense() {
    if (!this.newExpense.name || !this.newExpense.category || this.newExpense.amount <= 0) return;
    const payload = { ...this.newExpense };
    if (!payload.monthlyBillId) payload.monthlyBillId = null;
    if (!payload.debtId) payload.debtId = null;
    if (!payload.savingId) payload.savingId = null;
    this.api.createExpense(payload).subscribe(() => {
      this.newExpense = { name: '', amount: 0, category: '', expenseDate: this.todayISO, monthlyBillId: null, debtId: null, savingId: null };
      this.refresh();
    });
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

  onExpenseDebtChange() {
    if (this.newExpense.debtId != null) this.newExpense.monthlyBillId = null;
  }
  onExpenseBillChange() {
    if (this.newExpense.monthlyBillId != null) this.newExpense.debtId = null;
  }

  // Confirm dialog state
  confirmOpen = signal(false);
  confirmTitle = signal('');
  confirmMessage = signal('');
  confirmLabel = signal('Delete');
  private pendingAction: (() => void) | null = null;

  askConfirm(title: string, message: string, action: () => void) {
    this.confirmTitle.set(title);
    this.confirmMessage.set(message);
    this.pendingAction = action;
    this.confirmOpen.set(true);
  }
  onConfirmYes() {
    const a = this.pendingAction;
    this.confirmOpen.set(false);
    this.pendingAction = null;
    if (a) a();
  }
  onConfirmNo() {
    this.confirmOpen.set(false);
    this.pendingAction = null;
  }

  removeExpense(e: Expense) {
    this.askConfirm(
      'Remove expense?',
      `"${e.name}" will be permanently removed.`,
      () => { if (e.id != null) this.api.deleteExpense(e.id).subscribe(() => this.refresh()); }
    );
  }

  billNameFor(id: number | null | undefined): string | null {
    if (id == null) return null;
    const b = this.bills().find(bb => bb.id === id);
    return b?.name ?? null;
  }

  formatMoney(n: number | null | undefined): string {
    const v = Number(n ?? 0);
    return v.toLocaleString(undefined, { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 });
  }

  trackById(_: number, item: { id?: number }) { return item.id ?? _; }
  trackWeek(_: number, item: WeekData) { return item.weekStart.getTime(); }
}
