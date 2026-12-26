import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../services/api.service';
import { forkJoin } from 'rxjs';
import { Debt, Salary, Saving, Expense, MonthlyBill } from '../models/models';

interface PieSlice {
  name: string;
  value: number;
  percentage: number;
  color: string;
  arcLength: number;
  gap: number;
  offset: number;
}

interface PieData {
  title: string;
  description: string;
  slices: PieSlice[];
  total: number;
  isEmpty: boolean;
  emptyMessage: string;
}

@Component({
  selector: 'app-insights',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './insights.component.html',
})
export class InsightsComponent implements OnInit {
  salaries = signal<Salary[]>([]);
  debts = signal<Debt[]>([]);
  bills = signal<MonthlyBill[]>([]);
  savings = signal<Saving[]>([]);
  expenses = signal<Expense[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);

  readonly RADIUS = 80;
  readonly CIRCUMFERENCE = 2 * Math.PI * 80;

  // Vibrant but still-pleasant slice palette (distinct from brand accents)
  readonly SLICE_COLORS = [
    '#5EEAD4', // teal
    '#60A5FA', // blue
    '#A78BFA', // violet
    '#F472B6', // pink
    '#FB923C', // orange
    '#FBBF24', // amber
    '#A3E635', // lime
    '#34D399', // emerald
    '#22D3EE', // cyan
    '#E879F9', // fuchsia
    '#F87171', // red
    '#818CF8', // indigo
  ];

  private isActiveSalary(s: Salary): boolean {
    return !s.effectiveTo || Date.parse(s.effectiveTo) >= Date.now();
  }
  private isActiveBill(b: MonthlyBill): boolean {
    return !b.effectiveTo || Date.parse(b.effectiveTo) >= Date.now();
  }

  constructor(private api: ApiService) {}

  ngOnInit() { this.refresh(); }

  refresh() {
    this.loading.set(true);
    this.error.set(null);
    const now = new Date();
    forkJoin({
      salaries: this.api.getSalaries(),
      debts: this.api.getDebts(),
      bills: this.api.getMonthlyBills(),
      savings: this.api.getSavings(),
      expenses: this.api.getExpenses(now.getFullYear(), now.getMonth() + 1),
    }).subscribe({
      next: r => {
        this.salaries.set(r.salaries);
        this.debts.set(r.debts);
        this.bills.set(r.bills);
        this.savings.set(r.savings);
        this.expenses.set(r.expenses);
        this.loading.set(false);
      },
      error: e => {
        this.error.set('Could not reach the backend. Make sure it is running on :8081.');
        this.loading.set(false);
        console.error(e);
      }
    });
  }

  private computeSlices(items: { name: string; value: number }[]): PieSlice[] {
    const C = this.CIRCUMFERENCE;
    const total = items.reduce((s, i) => s + i.value, 0);
    if (total <= 0) return [];
    let cumulative = 0;
    return items.map((item, i) => {
      const proportion = item.value / total;
      const arcLength = C * proportion;
      const gap = C - arcLength;
      const offset = -C * cumulative;
      cumulative += proportion;
      return {
        name: item.name,
        value: item.value,
        percentage: proportion * 100,
        color: this.SLICE_COLORS[i % this.SLICE_COLORS.length],
        arcLength,
        gap,
        offset,
      };
    });
  }

  private sumValues(items: { value: number }[]): number {
    return items.reduce((s, i) => s + i.value, 0);
  }

  salaryChart = computed<PieData>(() => {
    const items = this.salaries()
      .filter(s => this.isActiveSalary(s))
      .map(s => ({ name: s.source, value: s.amount }))
      .sort((a, b) => b.value - a.value);
    const slices = this.computeSlices(items);
    return {
      title: 'Salary Sources',
      description: 'Where your income comes from',
      slices,
      total: this.sumValues(items),
      isEmpty: slices.length === 0,
      emptyMessage: 'Add a salary source on the Dashboard.',
    };
  });

  debtChart = computed<PieData>(() => {
    const items = this.debts()
      .filter(d => (d.remainingMonths ?? 0) > 0)
      .map(d => ({ name: d.name, value: d.amount }))
      .sort((a, b) => b.value - a.value);
    const slices = this.computeSlices(items);
    return {
      title: 'Monthly Debt',
      description: 'Each debt\'s share of your monthly debt payments',
      slices,
      total: this.sumValues(items),
      isEmpty: slices.length === 0,
      emptyMessage: 'No active debts.',
    };
  });

  billChart = computed<PieData>(() => {
    const items = this.bills()
      .filter(b => this.isActiveBill(b))
      .map(b => ({ name: b.name, value: b.amount }))
      .sort((a, b) => b.value - a.value);
    const slices = this.computeSlices(items);
    return {
      title: 'Monthly Bills',
      description: 'Share of recurring bills',
      slices,
      total: this.sumValues(items),
      isEmpty: slices.length === 0,
      emptyMessage: 'No monthly bills yet.',
    };
  });

  savingsChart = computed<PieData>(() => {
    const byBank = new Map<string, number>();
    for (const s of this.savings()) {
      byBank.set(s.bankName, (byBank.get(s.bankName) ?? 0) + s.amount);
    }
    const items = Array.from(byBank.entries())
      .map(([bank, amount]) => ({ name: bank, value: amount }))
      .sort((a, b) => b.value - a.value);
    const slices = this.computeSlices(items);
    return {
      title: 'Savings by Bank',
      description: 'Where your savings are parked',
      slices,
      total: this.sumValues(items),
      isEmpty: slices.length === 0,
      emptyMessage: 'No savings yet.',
    };
  });

  expensesChart = computed<PieData>(() => {
    const byCategory = new Map<string, number>();
    for (const e of this.expenses()) {
      byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
    }
    const items = Array.from(byCategory.entries())
      .map(([cat, amount]) => ({ name: cat, value: amount }))
      .sort((a, b) => b.value - a.value);
    const slices = this.computeSlices(items);
    return {
      title: "This Month's Expenses",
      description: 'Adhoc spending by category (current month)',
      slices,
      total: this.sumValues(items),
      isEmpty: slices.length === 0,
      emptyMessage: 'No expenses logged this month.',
    };
  });

  charts = computed<PieData[]>(() => [
    this.salaryChart(),
    this.debtChart(),
    this.billChart(),
    this.savingsChart(),
    this.expensesChart(),
  ]);

  formatMoney(n: number | null | undefined): string {
    const v = Number(n ?? 0);
    return v.toLocaleString(undefined, { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 });
  }

  trackByTitle(_: number, chart: PieData) { return chart.title; }
  trackByName(_: number, slice: PieSlice) { return slice.name; }
}
