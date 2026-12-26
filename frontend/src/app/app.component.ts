import { Component, effect, signal, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { AuthService } from './services/auth.service';
import { filter } from 'rxjs';

type Theme = 'light' | 'dark';
type Accent = 'teal' | 'blue' | 'violet' | 'rose' | 'amber' | 'emerald' | 'coral' | 'butter' | 'periwinkle';

// Pastel palettes — softer, lower saturation but still readable
const ACCENT_PALETTES: Record<Accent, Record<string, string>> = {
  teal: { // Mint
    '--brand-50':  '240 253 250', '--brand-100': '220 250 240',
    '--brand-200': '193 236 219', '--brand-300': '158 220 198',
    '--brand-400': '115 200 175', '--brand-500': '76 184 158',
    '--brand-600': '50 155 130',  '--brand-700': '36 125 105',
    '--brand-800': '28 95 80',    '--brand-900': '22 70 60',
  },
  blue: { // Sky
    '--brand-50':  '240 248 255', '--brand-100': '220 237 254',
    '--brand-200': '190 219 253', '--brand-300': '150 194 251',
    '--brand-400': '108 170 245', '--brand-500': '95 155 235',
    '--brand-600': '75 125 200',  '--brand-700': '60 100 170',
    '--brand-800': '50 80 135',   '--brand-900': '40 60 100',
  },
  violet: { // Lavender
    '--brand-50':  '247 245 255', '--brand-100': '237 233 254',
    '--brand-200': '220 213 253', '--brand-300': '195 185 250',
    '--brand-400': '170 155 245', '--brand-500': '160 145 235',
    '--brand-600': '125 110 205', '--brand-700': '100 88 170',
    '--brand-800': '80 70 135',   '--brand-900': '60 55 105',
  },
  rose: { // Pink
    '--brand-50':  '255 243 246', '--brand-100': '254 228 234',
    '--brand-200': '253 205 216', '--brand-300': '250 175 191',
    '--brand-400': '245 140 165', '--brand-500': '235 115 145',
    '--brand-600': '195 80 115',  '--brand-700': '160 60 90',
    '--brand-800': '130 48 70',   '--brand-900': '100 38 55',
  },
  amber: { // Peach
    '--brand-50':  '255 249 240', '--brand-100': '254 240 220',
    '--brand-200': '253 220 180', '--brand-300': '251 195 135',
    '--brand-400': '246 170 100', '--brand-500': '235 150 80',
    '--brand-600': '195 115 50',  '--brand-700': '160 90 40',
    '--brand-800': '128 72 32',   '--brand-900': '95 55 25',
  },
  emerald: { // Sage
    '--brand-50':  '245 252 248', '--brand-100': '225 245 232',
    '--brand-200': '200 230 210', '--brand-300': '170 215 185',
    '--brand-400': '130 195 160', '--brand-500': '100 180 142',
    '--brand-600': '70 140 110',  '--brand-700': '55 112 90',
    '--brand-800': '42 88 70',    '--brand-900': '32 68 55',
  },
  coral: { // Coral — warm salmon pastel
    '--brand-50':  '255 245 240', '--brand-100': '254 228 220',
    '--brand-200': '253 205 192', '--brand-300': '250 175 155',
    '--brand-400': '245 145 120', '--brand-500': '232 118 95',
    '--brand-600': '195 92 72',   '--brand-700': '165 73 55',
    '--brand-800': '130 58 42',   '--brand-900': '95 42 30',
  },
  butter: { // Butter — soft golden yellow
    '--brand-50':  '255 253 235', '--brand-100': '254 245 200',
    '--brand-200': '252 232 155', '--brand-300': '250 215 110',
    '--brand-400': '245 195 75',  '--brand-500': '235 180 60',
    '--brand-600': '180 130 35',  '--brand-700': '150 105 28',
    '--brand-800': '118 82 22',   '--brand-900': '88 62 18',
  },
  periwinkle: { // Periwinkle — blue-violet bridge
    '--brand-50':  '242 245 255', '--brand-100': '225 232 254',
    '--brand-200': '200 212 250', '--brand-300': '170 185 245',
    '--brand-400': '145 165 240', '--brand-500': '130 150 230',
    '--brand-600': '105 122 195', '--brand-700': '85 100 162',
    '--brand-800': '68 82 130',   '--brand-900': '52 62 100',
  },
};

const ACCENT_META: { id: Accent; label: string; swatch: string }[] = [
  { id: 'teal',       label: 'Mint',       swatch: '#4CB89E' },
  { id: 'blue',       label: 'Sky',        swatch: '#5F9BEB' },
  { id: 'violet',     label: 'Lavender',   swatch: '#A091EB' },
  { id: 'rose',       label: 'Pink',       swatch: '#EB7391' },
  { id: 'amber',      label: 'Peach',      swatch: '#EB9650' },
  { id: 'emerald',    label: 'Sage',       swatch: '#64B48E' },
  { id: 'coral',      label: 'Coral',      swatch: '#E8765F' },
  { id: 'butter',     label: 'Butter',     swatch: '#EBB43C' },
  { id: 'periwinkle', label: 'Periwinkle', swatch: '#8296E6' },
];

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="min-h-screen bg-gradient-to-br from-slate-50 via-white to-brand-50
                dark:from-slate-950 dark:via-slate-900 dark:to-slate-900
                relative overflow-hidden transition-colors">
      <div class="absolute top-0 right-0 w-96 h-96 bg-brand-200/30 dark:bg-brand-500/10 rounded-full blur-3xl -translate-y-20 translate-x-20 pointer-events-none"></div>
      <div class="absolute bottom-0 left-0 w-96 h-96 bg-indigo-200/30 dark:bg-indigo-900/20 rounded-full blur-3xl translate-y-20 -translate-x-20 pointer-events-none"></div>

      <div class="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <header class="flex items-center justify-between mb-6 gap-4 flex-wrap">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shadow-md font-bold">₱</div>
            <div>
              <h1 class="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">Budget Tracker</h1>
              <p class="text-xs text-slate-500 dark:text-slate-400">Salary · Debt · Bills · Savings · Expenses</p>
            </div>
          </div>
          <div class="flex items-center gap-3 flex-wrap">
            @if (showNav()) {
            <nav class="flex items-center gap-1 bg-white dark:bg-slate-800 rounded-xl shadow-card border border-slate-100 dark:border-slate-700 p-1">
              <a routerLink="/dashboard" routerLinkActive="bg-brand-600 text-white shadow"
                 class="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition">
                Dashboard
              </a>
              <a routerLink="/weekly" routerLinkActive="bg-brand-600 text-white shadow"
                 class="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition">
                Weekly
              </a>
              <a routerLink="/monthly" routerLinkActive="bg-brand-600 text-white shadow"
                 class="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition">
                Monthly &amp; Forecast
              </a>
              <a routerLink="/transactions" routerLinkActive="bg-brand-600 text-white shadow"
                 class="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition">
                Transactions
              </a>
              <a routerLink="/insights" routerLinkActive="bg-brand-600 text-white shadow"
                 class="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition">
                Insights
              </a>
            </nav>
            }

            <!-- User chip + logout -->
            @if (auth.isAuthenticated()) {
              <div class="relative">
                <button (click)="userMenuOpen.set(!userMenuOpen())"
                        class="flex items-center gap-2 bg-white dark:bg-slate-800 rounded-xl shadow-card border border-slate-100 dark:border-slate-700 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-700 transition">
                  <div class="w-7 h-7 rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-white flex items-center justify-center text-xs font-bold">
                    {{ userInitial() }}
                  </div>
                  <span class="text-sm font-semibold text-slate-700 dark:text-slate-200 hidden sm:inline">{{ auth.user()?.username }}</span>
                  <svg class="w-4 h-4 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M6 9l6 6 6-6"/>
                  </svg>
                </button>
                @if (userMenuOpen()) {
                  <div class="absolute right-0 top-12 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-700 p-2 z-20 animate-fade-in-up min-w-[180px]">
                    <div class="px-3 py-2 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-700 mb-1">
                      Signed in as<br/>
                      <span class="font-semibold text-slate-800 dark:text-slate-100">{{ auth.user()?.username }}</span>
                    </div>
                    <a routerLink="/settings" (click)="userMenuOpen.set(false)"
                       class="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition flex items-center gap-2">
                      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="12" r="3"/>
                        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
                      </svg>
                      Manage Categories
                    </a>
                    <button (click)="logout()"
                            class="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition flex items-center gap-2">
                      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                        <polyline points="16 17 21 12 16 7"/>
                        <line x1="21" y1="12" x2="9" y2="12"/>
                      </svg>
                      Sign out
                    </button>
                  </div>
                }
              </div>
            }

            <!-- Accent picker -->
            <div class="relative">
              <button
                (click)="paletteOpen.set(!paletteOpen())"
                title="Change accent color"
                class="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 shadow-card border border-slate-100 dark:border-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-700 transition">
                <svg class="w-5 h-5 text-slate-700 dark:text-slate-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="13.5" cy="6.5" r="1.5"/>
                  <circle cx="17.5" cy="10.5" r="1.5"/>
                  <circle cx="8.5" cy="7.5" r="1.5"/>
                  <circle cx="6.5" cy="12.5" r="1.5"/>
                  <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.5-.7 1.5-1.5 0-.4-.2-.8-.5-1-.3-.3-.5-.6-.5-1 0-.8.7-1.5 1.5-1.5H16c3.3 0 6-2.7 6-6 0-5-4.5-9-10-9z"/>
                </svg>
              </button>

              @if (paletteOpen()) {
                <div class="absolute right-0 top-12 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-700 p-3 z-20 animate-fade-in-up min-w-[220px]">
                  <div class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 px-1">Accent color</div>
                  <div class="grid grid-cols-3 gap-2">
                    @for (a of accents; track a.id) {
                      <button
                        (click)="setAccent(a.id); paletteOpen.set(false)"
                        [title]="a.label"
                        class="group flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 transition">
                        <span class="w-8 h-8 rounded-full shadow-md transition-transform group-hover:scale-110 ring-2"
                              [style.background-color]="a.swatch"
                              [style.--tw-ring-color]="a.swatch"
                              [class.ring-offset-2]="accent() === a.id"
                              [class.ring-offset-white]="accent() === a.id"
                              [class.dark:ring-offset-slate-800]="accent() === a.id"
                              [class.ring-transparent]="accent() !== a.id"></span>
                        <span class="text-[11px] font-medium text-slate-600 dark:text-slate-300">{{ a.label }}</span>
                      </button>
                    }
                  </div>
                </div>
              }
            </div>

            <!-- Dark mode toggle -->
            <button
              (click)="toggleTheme()"
              [title]="theme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
              class="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 shadow-card border border-slate-100 dark:border-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-700 transition">
              @if (theme() === 'dark') {
                <svg class="w-5 h-5 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="4"/>
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
                </svg>
              } @else {
                <svg class="w-5 h-5 text-slate-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                </svg>
              }
            </button>
          </div>
        </header>

        <router-outlet></router-outlet>

        <footer class="text-center text-xs text-slate-400 dark:text-slate-500 mt-10">
          Built with Angular + Spring Boot + PostgreSQL · Dockerized
        </footer>
      </div>
    </div>
  `,
})
export class AppComponent {
  theme = signal<Theme>(this.getInitialTheme());
  accent = signal<Accent>(this.getInitialAccent());
  paletteOpen = signal(false);
  userMenuOpen = signal(false);
  accents = ACCENT_META;

  auth = inject(AuthService);
  private router = inject(Router);

  /** Hide the main nav while the user is on the login page. */
  private currentUrl = signal(this.router.url);
  showNav = computed(() =>
    this.auth.isAuthenticated() && !this.currentUrl().startsWith('/login')
  );

  userInitial = computed(() => {
    const u = this.auth.user()?.username || '?';
    return u.charAt(0).toUpperCase();
  });

  logout() {
    this.userMenuOpen.set(false);
    this.auth.logout();
  }

  constructor() {
    // Track route for nav visibility
    this.router.events
      .pipe(filter(e => e instanceof NavigationEnd))
      .subscribe(() => this.currentUrl.set(this.router.url));

    // Re-verify stored token on load (clears it if the server says it's expired)
    if (this.auth.isAuthenticated()) {
      this.auth.verify().subscribe();
    }

    effect(() => {
      const t = this.theme();
      const root = document.documentElement;
      if (t === 'dark') root.classList.add('dark');
      else root.classList.remove('dark');
      try { localStorage.setItem('theme', t); } catch {}
    });

    effect(() => {
      const a = this.accent();
      const palette = ACCENT_PALETTES[a];
      const root = document.documentElement;
      for (const [k, v] of Object.entries(palette)) {
        root.style.setProperty(k, v);
      }
      try { localStorage.setItem('accent', a); } catch {}
    });
  }

  toggleTheme() {
    this.theme.set(this.theme() === 'dark' ? 'light' : 'dark');
  }

  setAccent(a: Accent) {
    this.accent.set(a);
  }

  private getInitialTheme(): Theme {
    try {
      const saved = localStorage.getItem('theme') as Theme | null;
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {}
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  private getInitialAccent(): Accent {
    try {
      const saved = localStorage.getItem('accent') as Accent | null;
      if (saved && ACCENT_PALETTES[saved]) return saved;
    } catch {}
    return 'teal';
  }
}
