import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api.service';
import { Category, CategoryType } from '../models/models';
import { ConfirmDialogComponent } from './confirm-dialog.component';

interface Section {
  type: CategoryType;
  label: string;
  description: string;
  icon: string; // tailwind text color class
  accent: string; // tailwind bg color
}

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent],
  templateUrl: './settings.component.html',
})
export class SettingsComponent implements OnInit {
  private api = inject(ApiService);

  categories = signal<Category[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);
  info = signal<string | null>(null);

  readonly sections: Section[] = [
    {
      type: 'EXPENSE',
      label: 'Expenses',
      description: 'Adhoc expenses (Dashboard, Weekly, Monthly)',
      icon: 'text-amber-600 dark:text-amber-400',
      accent: 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200',
    },
    {
      type: 'BILL',
      label: 'Monthly Bills',
      description: 'Recurring charges',
      icon: 'text-brand-600 dark:text-brand-400',
      accent: 'bg-brand-100 dark:bg-brand-900/40 text-brand-800 dark:text-brand-200',
    },
    {
      type: 'DEBT',
      label: 'Debts',
      description: 'Loans and installment payments',
      icon: 'text-rose-600 dark:text-rose-400',
      accent: 'bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-200',
    },
    {
      type: 'SAVING',
      label: 'Savings',
      description: 'Savings account purpose/goal labels',
      icon: 'text-indigo-600 dark:text-indigo-400',
      accent: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-800 dark:text-indigo-200',
    },
  ];

  // Per-section new-name inputs
  newName: Record<CategoryType, string> = { EXPENSE: '', BILL: '', DEBT: '', SAVING: '' };

  // Edit state
  editingId = signal<number | null>(null);
  editDraft = '';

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
    this.api.getCategories().subscribe({
      next: (r) => { this.categories.set(r); this.loading.set(false); },
      error: (e) => {
        this.error.set('Could not load categories. Make sure the backend is running on :8081.');
        this.loading.set(false);
        console.error(e);
      },
    });
  }

  of(type: CategoryType) {
    return computed(() => this.categories().filter(c => c.type === type));
  }

  add(type: CategoryType) {
    const name = (this.newName[type] || '').trim();
    if (!name) return;
    this.error.set(null);
    this.info.set(null);
    this.api.createCategory(type, name).subscribe({
      next: () => {
        this.newName[type] = '';
        this.info.set(`Added "${name}" to ${this.sectionLabel(type)}.`);
        this.refresh();
      },
      error: (e) => {
        this.error.set(e?.error?.error || 'Could not create category.');
      },
    });
  }

  startEdit(c: Category) {
    this.editingId.set(c.id!);
    this.editDraft = c.name;
  }
  cancelEdit() {
    this.editingId.set(null);
    this.editDraft = '';
  }
  saveEdit(c: Category) {
    const name = this.editDraft.trim();
    if (!name || name === c.name) { this.cancelEdit(); return; }
    this.error.set(null);
    this.api.updateCategory(c.id!, name, c.type).subscribe({
      next: () => {
        this.info.set(`Renamed "${c.name}" to "${name}".`);
        this.cancelEdit();
        this.refresh();
      },
      error: (e) => this.error.set(e?.error?.error || 'Could not rename category.'),
    });
  }

  loadDefaults() {
    this.error.set(null);
    this.info.set(null);
    this.api.seedDefaultCategories().subscribe({
      next: (r) => {
        if (r.added === 0) {
          this.info.set('All default categories are already in place — nothing to add.');
        } else {
          this.info.set(`Added ${r.added} default categor${r.added === 1 ? 'y' : 'ies'}.`);
        }
        this.refresh();
      },
      error: (e) => this.error.set(e?.error?.error || 'Could not load defaults.'),
    });
  }

  remove(c: Category) {
    this.askConfirm(
      `Delete category "${c.name}"?`,
      `Any ${this.sectionLabel(c.type).toLowerCase()} already using "${c.name}" will keep that label — only the autocomplete option is removed. This cannot be undone.`,
      'Delete',
      () => {
        this.api.deleteCategory(c.id!).subscribe({
          next: () => { this.info.set(`Deleted "${c.name}".`); this.refresh(); },
          error: (e) => this.error.set(e?.error?.error || 'Could not delete category.'),
        });
      },
    );
  }

  sectionLabel(type: CategoryType) {
    return this.sections.find(s => s.type === type)?.label ?? type;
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
