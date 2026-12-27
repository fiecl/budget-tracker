import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api.service';
import { MonthlySummary, ForecastEntry, Expense, MonthlyBill, Debt, Saving, Category } from '../models/models';
import { ConfirmDialogComponent } from './confirm-dialog.component';
// Response wrapper handled inline; we store entries + starting savings separately.

interface TimelineItem {
  id: number;
  name: string;
  category: string;
  remainingMonths: number;
  monthlyPayment: number;
  endLabel: string;
  widthPercent: number;
  gradient: string;
}
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-monthly',
  standalone: true,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent],
  templateUrl: './monthly.component.html',
})
export class MonthlyComponent implements OnInit {
  // Picker state
  now = new Date();
  selectedYear = signal(this.now.getFullYear());
  selectedMonth = signal(this.now.getMonth() + 1); // 1-12
  forecastMonths = signal(12);

  // Data
  monthly = signal<MonthlySummary | null>(null);
  forecast = signal<ForecastEntry[]>([]);
  startingSavings = signal<number>(0);
  bills = signal<MonthlyBill[]>([]);
  debts = signal<Debt[]>([]);
  savings = signal<Saving[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);

  // Expense form (inside selected month)
  newExpense: Expense = { name: '', amount: 0, category: '', expenseDate: '', monthlyBillId: null, debtId: null, savingId: null };

  readonly months = [
    { v: 1, n: 'Jan' }, { v: 2, n: 'Feb' }, { v: 3, n: 'Mar' },
    { v: 4, n: 'Apr' }, { v: 5, n: 'May' }, { v: 6, n: 'Jun' },
    { v: 7, n: 'Jul' }, { v: 8, n: 'Aug' }, { v: 9, n: 'Sep' },
    { v: 10, n: 'Oct' }, { v: 11, n: 'Nov' }, { v: 12, n: 'Dec' },
  ];

  readonly years = (() => {
    const current = new Date().getFullYear();
    const arr: number[] = [];
    for (let y = current - 2; y <= current + 3; y++) arr.push(y);
    return arr;
  })();

  // Expense categories now come from the backend (user-managed in Settings)
  categoriesAll = signal<Category[]>([]);
  expenseCategories = computed(() => this.categoriesAll().filter(c => c.type === 'EXPENSE').map(c => c.name));

  // Active-only filters for the link dropdowns (bills that haven't ended; debts not yet paid off)
  activeBills = computed(() => this.bills().filter(b => !b.effectiveTo || Date.parse(b.effectiveTo) >= Date.now()));
  activeDebts = computed(() => this.debts().filter(d => (d.remainingMonths ?? 0) > 0));

  expensesByCategoryArray = computed(() => {
    const m = this.monthly();
    if (!m?.expensesByCategory) return [];
    return Object.entries(m.expensesByCategory)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  });

  /** Richer per-category breakdown: count, average, min/max, and top expenses within each. */
  expensesByCategoryEnriched = computed(() => {
    const m = this.monthly();
    if (!m?.expenses || m.expenses.length === 0) return [];

    const groups = new Map<string, Expense[]>();
    for (const e of m.expenses) {
      const cat = e.category || 'Uncategorized';
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat)!.push(e);
    }

    return Array.from(groups.entries())
      .map(([category, items]) => {
        const amount = items.reduce((s, e) => s + Number(e.amount), 0);
        const sorted = [...items].sort((a, b) => Number(b.amount) - Number(a.amount));
        const amounts = items.map(e => Number(e.amount));
        return {
          category,
          amount,
          count: items.length,
          average: amount / items.length,
          max: Math.max(...amounts),
          topExpenses: sorted.slice(0, 5),
          extraCount: Math.max(0, items.length - 5),
        };
      })
      .sort((a, b) => b.amount - a.amount);
  });

  /** Headline stats for the bottom insight strip. */
  monthlyExpenseStats = computed(() => {
    const m = this.monthly();
    if (!m?.expenses || m.expenses.length === 0) return null;
    const expenses = m.expenses;
    const total = expenses.reduce((s, e) => s + Number(e.amount), 0);
    const amounts = expenses.map(e => Number(e.amount));
    const max = Math.max(...amounts);
    const biggest = expenses.find(e => Number(e.amount) === max) || expenses[0];
    const uniqueDates = new Set(expenses.map(e => e.expenseDate));
    const daysInMonth = new Date(this.selectedYear(), this.selectedMonth(), 0).getDate();
    return {
      total,
      count: expenses.length,
      average: total / expenses.length,
      biggest,
      daysWithExpenses: uniqueDates.size,
      daysInMonth,
      dailyAvg: total / daysInMonth,
    };
  });

  /** "yyyy-mm-dd" → "Dec 20" */
  shortDate(iso: string): string {
    try {
      const d = new Date(iso + 'T00:00:00');
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch { return iso; }
  }

  payoffMilestones = computed(() => {
    const f = this.forecast();
    if (!f.length) return [] as Array<ForecastEntry & { debtsEnded: number }>;
    const milestones: Array<ForecastEntry & { debtsEnded: number }> = [];
    for (let i = 1; i < f.length; i++) {
      const ended = f[i - 1].activeDebts - f[i].activeDebts;
      if (ended > 0) milestones.push({ ...f[i], debtsEnded: ended });
    }
    return milestones;
  });

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.resetExpenseDate();
    this.refresh();
  }

  resetExpenseDate() {
    const y = this.selectedYear();
    const m = String(this.selectedMonth()).padStart(2, '0');
    this.newExpense.expenseDate = `${y}-${m}-01`;
  }

  onMonthChange() {
    this.resetExpenseDate();
    this.refresh();
  }

  refresh() {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      monthly: this.api.getMonthly(this.selectedYear(), this.selectedMonth()),
      forecast: this.api.getForecast(this.forecastMonths()),
      bills: this.api.getMonthlyBills(),
      debts: this.api.getDebts(),
      savings: this.api.getSavings(),
      categories: this.api.getCategories('EXPENSE'),
    }).subscribe({
      next: (r) => {
        this.monthly.set(r.monthly);
        this.forecast.set(r.forecast.entries);
        this.startingSavings.set(r.forecast.startingSavings);
        this.bills.set(r.bills);
        this.debts.set(r.debts);
        this.savings.set(r.savings);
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

  onExpenseDebtChange() {
    if (this.newExpense.debtId != null) this.newExpense.monthlyBillId = null;
  }
  onExpenseBillChange() {
    if (this.newExpense.monthlyBillId != null) this.newExpense.debtId = null;
  }

  addExpense() {
    if (!this.newExpense.name || !this.newExpense.category || this.newExpense.amount <= 0) return;
    const payload = { ...this.newExpense };
    if (!payload.monthlyBillId) payload.monthlyBillId = null;
    if (!payload.debtId) payload.debtId = null;
    if (!payload.savingId) payload.savingId = null;
    this.api.createExpense(payload).subscribe(() => {
      this.newExpense = { name: '', amount: 0, category: '', expenseDate: '', monthlyBillId: null, debtId: null, savingId: null };
      this.resetExpenseDate();
      this.refresh();
    });
  }

  removeExpense(e: Expense) {
    this.askConfirm(
      'Remove expense?',
      `"${e.name}" will be permanently removed.`,
      () => { if (e.id != null) this.api.deleteExpense(e.id).subscribe(() => this.refresh()); }
    );
  }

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

  formatMoney(n: number | null | undefined): string {
    const v = Number(n ?? 0);
    return v.toLocaleString(undefined, { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 });
  }

  percent(part: number, total: number): number {
    if (!total) return 0;
    return Math.min(100, Math.round((part / total) * 100));
  }

  // Scale bar for forecast chart — based on projected total savings
  maxProjected = computed(() => {
    const f = this.forecast();
    const max = Math.max(...f.map(e => Math.abs(e.projectedTotalSavings)), 1);
    return max;
  });

  barWidth(n: number): string {
    const max = this.maxProjected();
    return `${Math.max(0, Math.min(100, (n / max) * 100))}%`;
  }

  // ────────────── Debt timeline ──────────────
  readonly timelineGradients = [
    'from-brand-500 to-brand-700',
    'from-indigo-500 to-violet-600',
    'from-rose-500 to-pink-600',
    'from-amber-400 to-orange-500',
    'from-emerald-500 to-teal-600',
    'from-sky-500 to-cyan-600',
    'from-fuchsia-500 to-purple-600',
  ];

  debtTimeline = computed<{ items: TimelineItem[], maxMonths: number }>(() => {
    const d = this.debts().filter(x => (x.remainingMonths ?? 0) > 0);
    if (!d.length) return { items: [], maxMonths: 0 };
    const sorted = [...d].sort((a, b) => a.remainingMonths - b.remainingMonths);
    const maxMonths = Math.max(...sorted.map(x => x.remainingMonths));
    const now = new Date();
    const items = sorted.map((x, i) => {
      const end = new Date(now.getFullYear(), now.getMonth() + x.remainingMonths, 1);
      const endLabel = end.toLocaleString(undefined, { month: 'short', year: 'numeric' });
      return {
        id: x.id!,
        name: x.name,
        category: x.category,
        remainingMonths: x.remainingMonths,
        monthlyPayment: x.amount,
        endLabel,
        widthPercent: maxMonths > 0 ? (x.remainingMonths / maxMonths) * 100 : 0,
        gradient: this.timelineGradients[i % this.timelineGradients.length],
      } as TimelineItem;
    });
    return { items, maxMonths };
  });

  timelineAxisLabels = computed(() => {
    const max = this.debtTimeline().maxMonths;
    if (max <= 0) return [];
    const now = new Date();
    // ~5 tick marks
    const stops = 5;
    const labels: { monthIndex: number, label: string, leftPercent: number }[] = [];
    for (let i = 0; i <= stops; i++) {
      const mIdx = Math.round((max / stops) * i);
      const d = new Date(now.getFullYear(), now.getMonth() + mIdx, 1);
      labels.push({
        monthIndex: mIdx,
        label: d.toLocaleString(undefined, { month: 'short', year: '2-digit' }),
        leftPercent: (mIdx / max) * 100,
      });
    }
    return labels;
  });

  totalMonthlyDebt = computed(() =>
    this.debts().reduce((sum, d) => sum + ((d.remainingMonths || 0) > 0 ? (d.amount || 0) : 0), 0)
  );

  totalRemainingDebt = computed(() =>
    this.debts().reduce((sum, d) => sum + ((d.remainingMonths || 0) * (d.amount || 0)), 0)
  );

  lastPayoffLabel = computed(() => {
    const items = this.debtTimeline().items;
    return items.length > 0 ? items[items.length - 1].endLabel : '';
  });

  /** Minimum width (px) for the timeline canvas. Scales ~28px per month so long
   *  timelines become horizontally scrollable instead of clipping. */
  timelineMinWidth = computed(() => {
    const max = this.debtTimeline().maxMonths;
    const PX_PER_MONTH = 28;
    const FLOOR = 600;
    return Math.max(FLOOR, max * PX_PER_MONTH);
  });

  trackById(_: number, item: { id?: number }) { return item.id ?? _; }
  trackByYm(_: number, item: ForecastEntry) { return item.yearMonth; }
  trackTimeline(_: number, item: TimelineItem) { return item.id; }
}
