import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  Debt, Salary, Saving, Summary, Expense, MonthlySummary, ForecastResponse, MonthlyBill,
  SavingTransaction, TransferRequest, Category, CategoryType,
} from '../models/models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private base = (window as any).__API_BASE__ || 'http://localhost:8081';

  constructor(private http: HttpClient) {}

  // Debts
  getDebts(): Observable<Debt[]> { return this.http.get<Debt[]>(`${this.base}/api/debts`); }
  createDebt(d: Debt): Observable<Debt> { return this.http.post<Debt>(`${this.base}/api/debts`, d); }
  updateDebt(id: number, d: Debt): Observable<Debt> { return this.http.put<Debt>(`${this.base}/api/debts/${id}`, d); }
  deleteDebt(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/api/debts/${id}`); }

  // Salaries
  getSalaries(): Observable<Salary[]> { return this.http.get<Salary[]>(`${this.base}/api/salaries`); }
  createSalary(s: Salary): Observable<Salary> { return this.http.post<Salary>(`${this.base}/api/salaries`, s); }
  updateSalary(id: number, s: Salary): Observable<Salary> { return this.http.put<Salary>(`${this.base}/api/salaries/${id}`, s); }
  deleteSalary(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/api/salaries/${id}`); }
  createSalaryVersion(id: number, newAmount: number, effectiveFrom: string): Observable<Salary> {
    return this.http.post<Salary>(`${this.base}/api/salaries/${id}/version`, {
      source: '', amount: newAmount, effectiveFrom,
    });
  }

  // Savings
  getSavings(): Observable<Saving[]> { return this.http.get<Saving[]>(`${this.base}/api/savings`); }
  createSaving(s: Saving): Observable<Saving> { return this.http.post<Saving>(`${this.base}/api/savings`, s); }
  updateSaving(id: number, s: Saving): Observable<Saving> { return this.http.put<Saving>(`${this.base}/api/savings/${id}`, s); }
  deleteSaving(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/api/savings/${id}`); }

  // Saving transactions
  getSavingTransactions(savingId: number): Observable<SavingTransaction[]> {
    return this.http.get<SavingTransaction[]>(`${this.base}/api/savings/${savingId}/transactions`);
  }
  createSavingTransaction(savingId: number, t: Partial<SavingTransaction>): Observable<SavingTransaction> {
    return this.http.post<SavingTransaction>(`${this.base}/api/savings/${savingId}/transactions`, t);
  }
  deleteSavingTransaction(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/api/savings/transactions/${id}`);
  }
  /** ALL transactions for the current user, newest first. Powers the Transaction History page. */
  getAllTransactions(): Observable<SavingTransaction[]> {
    return this.http.get<SavingTransaction[]>(`${this.base}/api/savings/transactions`);
  }
  transferBetweenSavings(req: TransferRequest): Observable<SavingTransaction[]> {
    return this.http.post<SavingTransaction[]>(`${this.base}/api/savings/transfer`, req);
  }

  // Expenses (adhoc bills)
  getExpenses(year?: number, month?: number): Observable<Expense[]> {
    let params = new HttpParams();
    if (year != null && month != null) {
      params = params.set('year', year).set('month', month);
    }
    return this.http.get<Expense[]>(`${this.base}/api/expenses`, { params });
  }
  createExpense(e: Expense): Observable<Expense> { return this.http.post<Expense>(`${this.base}/api/expenses`, e); }
  updateExpense(id: number, e: Expense): Observable<Expense> { return this.http.put<Expense>(`${this.base}/api/expenses/${id}`, e); }
  deleteExpense(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/api/expenses/${id}`); }

  // Monthly Bills (recurring)
  getMonthlyBills(): Observable<MonthlyBill[]> { return this.http.get<MonthlyBill[]>(`${this.base}/api/monthly-bills`); }
  createMonthlyBill(b: MonthlyBill): Observable<MonthlyBill> { return this.http.post<MonthlyBill>(`${this.base}/api/monthly-bills`, b); }
  updateMonthlyBill(id: number, b: MonthlyBill): Observable<MonthlyBill> { return this.http.put<MonthlyBill>(`${this.base}/api/monthly-bills/${id}`, b); }
  deleteMonthlyBill(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/api/monthly-bills/${id}`); }
  createBillVersion(id: number, newAmount: number, effectiveFrom: string): Observable<MonthlyBill> {
    return this.http.post<MonthlyBill>(`${this.base}/api/monthly-bills/${id}/version`, {
      name: '', category: '', amount: newAmount, effectiveFrom,
    });
  }

  // Summary
  getSummary(): Observable<Summary> { return this.http.get<Summary>(`${this.base}/api/summary`); }

  // Weekly budget (singleton target for weekly expenses)
  getWeeklyBudget(): Observable<{ id: number, amount: number }> {
    return this.http.get<any>(`${this.base}/api/weekly-budget`);
  }
  updateWeeklyBudget(amount: number): Observable<{ id: number, amount: number }> {
    return this.http.put<any>(`${this.base}/api/weekly-budget`, { amount });
  }

  // Monthly summary
  getMonthly(year: number, month: number): Observable<MonthlySummary> {
    const params = new HttpParams().set('year', year).set('month', month);
    return this.http.get<MonthlySummary>(`${this.base}/api/monthly`, { params });
  }

  // Categories (per-user, per-type)
  getCategories(type?: CategoryType): Observable<Category[]> {
    let params = new HttpParams();
    if (type) params = params.set('type', type);
    return this.http.get<Category[]>(`${this.base}/api/categories`, { params });
  }
  createCategory(type: CategoryType, name: string): Observable<Category> {
    return this.http.post<Category>(`${this.base}/api/categories`, { type, name });
  }
  updateCategory(id: number, name: string, type: CategoryType): Observable<Category> {
    return this.http.put<Category>(`${this.base}/api/categories/${id}`, { type, name });
  }
  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/api/categories/${id}`);
  }
  /** Adds any default categories the current user is missing. Returns the number added. */
  seedDefaultCategories(): Observable<{ added: number }> {
    return this.http.post<{ added: number }>(`${this.base}/api/categories/seed-defaults`, {});
  }

  // Forecast next N months
  getForecast(months = 12): Observable<ForecastResponse> {
    const params = new HttpParams().set('months', months);
    return this.http.get<ForecastResponse>(`${this.base}/api/forecast`, { params });
  }
}
