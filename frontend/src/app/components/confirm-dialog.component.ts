import { Component, Input, Output, EventEmitter, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (open) {
      <!-- Backdrop + centered dialog -->
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
        <!-- Backdrop with blur -->
        <div class="absolute inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm"
             (click)="cancel.emit()"></div>

        <!-- Dialog card -->
        <div class="relative w-full max-w-md bg-white dark:bg-slate-800 rounded-2xl shadow-2xl
                    border border-slate-200 dark:border-slate-700 p-6 animate-fade-in-up"
             role="alertdialog" aria-modal="true">
          <!-- Top: icon + title + message -->
          <div class="flex items-start gap-4">
            <div class="w-12 h-12 shrink-0 rounded-full bg-rose-100 dark:bg-rose-900/40
                        text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                <path d="M12 9v4"/>
                <path d="M12 17h.01"/>
              </svg>
            </div>
            <div class="flex-1 min-w-0 pt-1">
              <h3 class="text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight">{{ title }}</h3>
              <p class="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">{{ message }}</p>
            </div>
          </div>

          <!-- Buttons -->
          <div class="flex justify-end gap-2 mt-6">
            <button class="btn-ghost" (click)="cancel.emit()" autofocus>Cancel</button>
            <button class="btn bg-rose-600 text-white hover:bg-rose-700
                           hover:shadow-md hover:-translate-y-0.5 hover:shadow-rose-500/40
                           active:scale-[0.97]"
                    (click)="confirm.emit()">
              {{ confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  @Input() open = false;
  @Input() title = 'Are you sure?';
  @Input() message = 'This action cannot be undone.';
  @Input() confirmLabel = 'Delete';
  @Output() cancel = new EventEmitter<void>();
  @Output() confirm = new EventEmitter<void>();

  /** ESC closes the dialog */
  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.open) this.cancel.emit();
  }
}
