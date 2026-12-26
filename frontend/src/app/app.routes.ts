import { Routes } from '@angular/router';
import { DashboardComponent } from './components/dashboard.component';
import { MonthlyComponent } from './components/monthly.component';
import { InsightsComponent } from './components/insights.component';
import { WeeklyComponent } from './components/weekly.component';
import { TransactionsComponent } from './components/transactions.component';
import { SettingsComponent } from './components/settings.component';
import { LoginComponent } from './components/login.component';
import { authGuard, guestGuard } from './services/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] },
  { path: 'weekly', component: WeeklyComponent, canActivate: [authGuard] },
  { path: 'monthly', component: MonthlyComponent, canActivate: [authGuard] },
  { path: 'transactions', component: TransactionsComponent, canActivate: [authGuard] },
  { path: 'insights', component: InsightsComponent, canActivate: [authGuard] },
  { path: 'settings', component: SettingsComponent, canActivate: [authGuard] },
  { path: '**', redirectTo: 'dashboard' },
];
