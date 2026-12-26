import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="min-h-[70vh] flex items-center justify-center px-4">
      <div class="w-full max-w-md">
        <div class="card animate-fade-in-up">
          <div class="flex items-center gap-3 mb-6">
            <div class="w-12 h-12 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shadow-md font-bold text-xl">₱</div>
            <div>
              <h1 class="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {{ mode() === 'login' ? 'Welcome back' : 'Create an account' }}
              </h1>
              <p class="text-sm text-slate-500 dark:text-slate-400">
                {{ mode() === 'login' ? 'Sign in to your budget tracker' : 'Join to start tracking' }}
              </p>
            </div>
          </div>

          @if (error()) {
            <div class="mb-4 rounded-lg bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-700 text-rose-800 dark:text-rose-200 px-4 py-3 text-sm animate-fade-in-up">
              {{ error() }}
            </div>
          }

          <form (ngSubmit)="submit()" class="space-y-4">
            <div>
              <label class="label">Username</label>
              <input class="input" type="text" [(ngModel)]="username" name="username" autocomplete="username"
                     [disabled]="loading()" required />
            </div>
            <div>
              <label class="label">Password</label>
              <div class="relative">
                <input class="input pr-10" [type]="showPassword() ? 'text' : 'password'"
                       [(ngModel)]="password" name="password"
                       [autocomplete]="mode() === 'login' ? 'current-password' : 'new-password'"
                       [disabled]="loading()" required />
                <button type="button" tabindex="-1"
                        class="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
                        (click)="showPassword.set(!showPassword())"
                        [title]="showPassword() ? 'Hide password' : 'Show password'">
                  @if (showPassword()) {
                    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                  } @else {
                    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  }
                </button>
              </div>
            </div>

            <button type="submit" class="btn-primary w-full" [disabled]="loading()">
              @if (loading()) {
                <span class="inline-flex items-center gap-2">
                  <svg class="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" stroke-linecap="round"/></svg>
                  {{ mode() === 'login' ? 'Signing in…' : 'Creating…' }}
                </span>
              } @else {
                {{ mode() === 'login' ? 'Sign in' : 'Create account' }}
              }
            </button>
          </form>

          <div class="text-center text-xs text-slate-500 dark:text-slate-400 mt-5">
            @if (mode() === 'login') {
              Don't have an account?
              <button class="text-brand-600 dark:text-brand-400 font-semibold hover:underline" (click)="switchMode('register')">Create one</button>
            } @else {
              Already have an account?
              <button class="text-brand-600 dark:text-brand-400 font-semibold hover:underline" (click)="switchMode('login')">Sign in</button>
            }
          </div>
        </div>

        <p class="text-center text-xs text-slate-400 dark:text-slate-500 mt-4">
          Your data stays in your local Postgres volume.
        </p>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  mode = signal<'login' | 'register'>('login');
  username = '';
  password = '';
  showPassword = signal(false);
  loading = signal(false);
  error = signal<string | null>(null);

  switchMode(m: 'login' | 'register') {
    this.mode.set(m);
    this.error.set(null);
  }

  submit() {
    const u = this.username.trim();
    const p = this.password;
    if (!u || !p) {
      this.error.set('Username and password are required.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    const req$ = this.mode() === 'login'
      ? this.auth.login(u, p)
      : this.auth.register(u, p);
    req$.subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (e) => {
        this.loading.set(false);
        const msg = e?.error?.error || (this.mode() === 'login' ? 'Invalid username or password.' : 'Could not create account.');
        this.error.set(msg);
      }
    });
  }
}
