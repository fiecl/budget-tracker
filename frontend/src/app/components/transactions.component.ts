import { Component, OnInit, computed, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService } from '../services/api.service';
import { Saving, SavingTransaction, TransactionType } from '../models/models';
import { ConfirmDialogComponent } from './confirm-dialog.component';

type FilterType = 'all' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER';

interface EnrichedTxn extends SavingTransaction {
  savingName?: string;
  savingCategory?: string;
  isTransfer: boolean;
  isFromExpense: boolean;
}

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent],
  templateUrl: './transactions.component.html',
})
export class TransactionsComponent implements OnInit {
  private api = inject(ApiService);

  transactions = signal<SavingTransaction[]>([]);
  savings = signal<Saving[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);

  // Filters
  filterType = signal<FilterType>('all');
  filterSavingId = signal<number | 'all'>('all');
  filterStartDate = signal<string>('');
  filterEndDate = signal<string>('');

  Math = Math;

  // Confirm dialog
  confirmOpen = signal(false);
  confirmTitle = signal('');
  confirmMessage = signal('');
  confirmLabel = signal('Delete');
  private pendingAction: (() => void) | null = null;

  ngOnInit() { this.refresh(); }

  refresh() {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      txns: this.api.getAllTransactions(),
      savings: this.api.getSavings(),
    }).subscribe({
      next: (r) => {
        this.transactions.set(r.txns);
        this.savings.set(r.savings);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set('Could not reach the backend. Make sure it is running on :8081.');
        this.loading.set(false);
        console.error(e);
      },
    });
  }

  savingName(id: number | null | undefined): string {
    if (id == null) return '—';
    const s = this.savings().find(x => x.id === id);
    return s ? `${s.bankName} · ${s.category}` : `Bank #${id}`;
  }

  // Enrich each txn with saving info + flags
  enriched = computed<EnrichedTxn[]>(() => {
    const savings = this.savings();
    return this.transactions().map(t => {
      const s = savings.find(x => x.id === t.savingId);
      return {
        ...t,
        savingName: s ? s.bankName : undefined,
        savingCategory: s ? s.category : undefined,
        isTransfer: !!t.transferGroupId,
        isFromExpense: !!t.sourceExpenseId,
      };
    });
  });

  // Apply filters
  filtered = computed<EnrichedTxn[]>(() => {
    const type = this.filterType();
    const savingId = this.filterSavingId();
    const sd = this.filterStartDate();
    const ed = this.filterEndDate();

    return this.enriched().filter(t => {
      if (type === 'TRANSFER' && !t.isTransfer) return false;
      if ((type === 'DEPOSIT' || type === 'WITHDRAWAL')) {
        if (t.isTransfer) return false;
        if (t.type !== type) return false;
      }
      if (savingId !== 'all' && t.savingId !== savingId) return false;
      if (sd && t.transactionDate < sd) return false;
      if (ed && t.transactionDate > ed) return false;
      return true;
    });
  });

  // Group filtered by date (yyyy-mm-dd)
  grouped = computed<Array<{ date: string; items: EnrichedTxn[] }>>(() => {
    const groups = new Map<string, EnrichedTxn[]>();
    for (const t of this.filtered()) {
      const d = t.transactionDate;
      if (!groups.has(d)) groups.set(d, []);
      groups.get(d)!.push(t);
    }
    return Array.from(groups.entries()).map(([date, items]) => ({ date, items }));
  });

  // Totals across filtered set
  totalDeposits = computed(() => this.filtered()
    .filter(t => t.type === 'DEPOSIT')
    .reduce((s, t) => s + Number(t.amount), 0));
  totalWithdrawals = computed(() => this.filtered()
    .filter(t => t.type === 'WITHDRAWAL')
    .reduce((s, t) => s + Number(t.amount), 0));
  netChange = computed(() => this.totalDeposits() - this.totalWithdrawals());

  activeFilterCount = computed(() => {
    let n = 0;
    if (this.filterType() !== 'all') n++;
    if (this.filterSavingId() !== 'all') n++;
    if (this.filterStartDate()) n++;
    if (this.filterEndDate()) n++;
    return n;
  });

  clearFilters() {
    this.filterType.set('all');
    this.filterSavingId.set('all');
    this.filterStartDate.set('');
    this.filterEndDate.set('');
  }

  formatMoney(n: number | null | undefined): string {
    const v = Number(n ?? 0);
    return '₱' + v.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  formatDate(iso: string): string {
    try {
      const d = new Date(iso + 'T00:00:00');
      return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    } catch { return iso; }
  }

  // Delete
  removeTxn(t: EnrichedTxn) {
    if (t.isFromExpense) {
      this.askConfirm(
        'Remove expense-linked withdrawal?',
        'This withdrawal was created from an adhoc expense. Deleting it here only removes the bank side. Consider editing or deleting the expense itself for full cleanup.',
        'Delete anyway',
        () => this.doDelete(t.id!),
      );
      return;
    }
    if (t.isTransfer) {
      this.askConfirm(
        'Delete transfer?',
        'This is one side of a transfer between two accounts. Both sides will be removed. This cannot be undone.',
        'Delete transfer',
        () => this.doDelete(t.id!),
      );
      return;
    }
    this.askConfirm(
      `Delete ${t.type.toLowerCase()}?`,
      `Remove ${this.formatMoney(t.amount)} ${t.type === 'DEPOSIT' ? 'deposit to' : 'withdrawal from'} ${this.savingName(t.savingId)}? This cannot be undone.`,
      'Delete',
      () => this.doDelete(t.id!),
    );
  }

  private doDelete(id: number) {
    this.api.deleteSavingTransaction(id).subscribe({
      next: () => this.refresh(),
      error: (e) => { this.error.set('Failed to delete transaction.'); console.error(e); },
    });
  }

  // --- Confirm dialog ---
  askConfirm(title: string, message: string, label: string, action: () => void) {
    this.confirmTitle.set(title);
    this.confirmMessage.set(message);
    this.confirmLabel.set(label);
    this.pendingAction = action;
    this.confirmOpen.set(true);
  }
  onConfirmYes() { this.confirmOpen.set(false); this.pendingAction?.(); this.pendingAction = null; }
  onConfirmNo() { this.confirmOpen.set(false); this.pendingAction = null; }
}
