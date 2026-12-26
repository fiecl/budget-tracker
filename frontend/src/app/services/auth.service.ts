import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, catchError, of } from 'rxjs';
import { Router } from '@angular/router';

export interface AuthUser {
  id: number;
  username: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
  ttlSeconds: number;
}

const STORAGE_KEY = 'budget-tracker-auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private base = (window as any).__API_BASE__ || 'http://localhost:8081';

  private _token = signal<string | null>(this.loadToken());
  private _user = signal<AuthUser | null>(this.loadUser());

  readonly token = this._token.asReadonly();
  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => !!this._token());

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.base}/api/auth/login`, { username, password }).pipe(
      tap(res => this.persist(res))
    );
  }

  register(username: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.base}/api/auth/register`, { username, password }).pipe(
      tap(res => this.persist(res))
    );
  }

  /** Call /me with the stored token to verify it's still valid. */
  verify(): Observable<AuthUser | null> {
    if (!this._token()) return of(null);
    return this.http.get<AuthUser>(`${this.base}/api/auth/me`).pipe(
      tap(u => this._user.set(u)),
      catchError(() => {
        this.logout(false);
        return of(null);
      })
    );
  }

  logout(navigate = true) {
    this._token.set(null);
    this._user.set(null);
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
    if (navigate) this.router.navigate(['/login']);
  }

  private persist(res: LoginResponse) {
    this._token.set(res.token);
    this._user.set(res.user);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: res.token, user: res.user }));
    } catch {}
  }

  private loadToken(): string | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.token ?? null;
    } catch { return null; }
  }

  private loadUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.user ?? null;
    } catch { return null; }
  }
}
