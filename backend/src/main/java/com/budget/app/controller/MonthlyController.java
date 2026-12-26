package com.budget.app.controller;

import com.budget.app.entity.Debt;
import com.budget.app.entity.Expense;
import com.budget.app.entity.MonthlyBill;
import com.budget.app.entity.Salary;
import com.budget.app.repository.DebtRepository;
import com.budget.app.repository.ExpenseRepository;
import com.budget.app.repository.MonthlyBillRepository;
import com.budget.app.repository.SalaryRepository;
import com.budget.app.repository.SavingRepository;
import com.budget.app.repository.SavingTransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class MonthlyController {
    private final DebtRepository debtRepo;
    private final SalaryRepository salaryRepo;
    private final ExpenseRepository expenseRepo;
    private final MonthlyBillRepository billRepo;
    private final SavingRepository savingRepo;
    private final SavingTransactionRepository txnRepo;

    /** Monthly payment ONLY if debt is active in this month:
     *  firstActiveMonth <= monthStart AND monthStart < endDate.
     *  A null firstActiveMonth means "active since forever" (legacy/untouched records). */
    private BigDecimal monthlyPaymentActiveFor(Debt d, LocalDate monthStart) {
        if (d.getAmount() == null) return BigDecimal.ZERO;
        if (d.getEndDate() == null || !d.getEndDate().isAfter(monthStart)) return BigDecimal.ZERO;
        if (d.getFirstActiveMonth() != null && d.getFirstActiveMonth().isAfter(monthStart)) return BigDecimal.ZERO;
        return d.getAmount();
    }

    private BigDecimal totalSavings() {
        BigDecimal t = txnRepo.computeTotalBalance();
        return t == null ? BigDecimal.ZERO : t;
    }

    @GetMapping("/monthly")
    public Map<String, Object> monthly(
            @RequestParam int year,
            @RequestParam int month) {

        YearMonth ym = YearMonth.of(year, month);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        // Salaries + Bills effective for THIS month (historical accuracy)
        List<Salary> monthSalaries = salaryRepo.findActiveForDateRange(start, end);
        BigDecimal totalSalaries = monthSalaries.stream()
                .map(s -> s.getAmount() == null ? BigDecimal.ZERO : s.getAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalMonthlyDebt = debtRepo.findAll().stream()
                .map(d -> monthlyPaymentActiveFor(d, start))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<MonthlyBill> bills = billRepo.findActiveForDateRange(start, end);
        List<Expense> monthExpenses = expenseRepo.findByExpenseDateBetweenOrderByExpenseDateDesc(start, end);

        Map<Long, BigDecimal> linkedSpendByBill = monthExpenses.stream()
                .filter(e -> e.getMonthlyBillId() != null)
                .collect(Collectors.groupingBy(
                        Expense::getMonthlyBillId,
                        Collectors.reducing(BigDecimal.ZERO,
                                e -> e.getAmount() == null ? BigDecimal.ZERO : e.getAmount(),
                                BigDecimal::add)
                ));

        BigDecimal effectiveMonthlyBills = BigDecimal.ZERO;
        List<Map<String, Object>> billBreakdown = new ArrayList<>();
        for (MonthlyBill b : bills) {
            BigDecimal budget = b.getAmount() == null ? BigDecimal.ZERO : b.getAmount();
            BigDecimal linked = linkedSpendByBill.getOrDefault(b.getId(), BigDecimal.ZERO);
            BigDecimal effective = budget.max(linked);
            boolean overBudget = linked.compareTo(budget) > 0;
            effectiveMonthlyBills = effectiveMonthlyBills.add(effective);

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("billId", b.getId());
            row.put("billName", b.getName());
            row.put("category", b.getCategory());
            row.put("budget", budget);
            row.put("linkedSpent", linked);
            row.put("effective", effective);
            row.put("overBudget", overBudget);
            billBreakdown.add(row);
        }

        BigDecimal unlinkedExpenses = monthExpenses.stream()
                .filter(e -> e.getMonthlyBillId() == null)
                .map(e -> e.getAmount() == null ? BigDecimal.ZERO : e.getAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalExpenses = monthExpenses.stream()
                .map(e -> e.getAmount() == null ? BigDecimal.ZERO : e.getAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, BigDecimal> expensesByCategory = monthExpenses.stream().collect(
                Collectors.groupingBy(
                        Expense::getCategory,
                        Collectors.reducing(BigDecimal.ZERO,
                                e -> e.getAmount() == null ? BigDecimal.ZERO : e.getAmount(),
                                BigDecimal::add)
                )
        );

        BigDecimal remaining = totalSalaries
                .subtract(totalMonthlyDebt)
                .subtract(effectiveMonthlyBills)
                .subtract(unlinkedExpenses);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("year", year);
        out.put("month", month);
        out.put("totalSalaries", totalSalaries);
        out.put("totalMonthlyDebt", totalMonthlyDebt);
        out.put("totalMonthlyBills", effectiveMonthlyBills);
        out.put("plannedMonthlyBills", bills.stream()
                .map(b -> b.getAmount() == null ? BigDecimal.ZERO : b.getAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add));
        out.put("unlinkedExpenses", unlinkedExpenses);
        out.put("totalExpenses", totalExpenses);
        out.put("remaining", remaining);
        out.put("expenses", monthExpenses);
        out.put("expensesByCategory", expensesByCategory);
        out.put("billBreakdown", billBreakdown);
        return out;
    }

    @GetMapping("/forecast")
    public Map<String, Object> forecast(
            @RequestParam(defaultValue = "12") int months) {

        YearMonth current = YearMonth.now();
        BigDecimal startingSavings = totalSavings();
        List<Debt> debts = debtRepo.findAll();

        List<Map<String, Object>> entries = new ArrayList<>();
        BigDecimal cumulativeSavings = BigDecimal.ZERO;

        for (int i = 0; i < months; i++) {
            YearMonth ym = current.plusMonths(i);
            LocalDate ms = ym.atDay(1);
            LocalDate me = ym.atEndOfMonth();

            // Use effective-at-time salaries and bills
            BigDecimal monthSalaries = salaryRepo.findActiveForDateRange(ms, me).stream()
                    .map(s -> s.getAmount() == null ? BigDecimal.ZERO : s.getAmount())
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal monthBills = billRepo.findActiveForDateRange(ms, me).stream()
                    .map(b -> b.getAmount() == null ? BigDecimal.ZERO : b.getAmount())
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal monthDebtPayment = BigDecimal.ZERO;
            int activeDebts = 0;
            for (Debt d : debts) {
                BigDecimal pay = monthlyPaymentActiveFor(d, ms);
                if (pay.compareTo(BigDecimal.ZERO) > 0) {
                    monthDebtPayment = monthDebtPayment.add(pay);
                    activeDebts++;
                }
            }

            BigDecimal monthNet = monthSalaries.subtract(monthDebtPayment).subtract(monthBills);

            // Projected balance at the START of this month (before this month's net is realized).
            // So the first row (current month) shows your CURRENT savings balance, not current + this month's net.
            BigDecimal projectedTotalSavings = startingSavings.add(cumulativeSavings);

            // Only AFTER capturing projectedTotalSavings do we add this month's net for future iterations
            cumulativeSavings = cumulativeSavings.add(monthNet);

            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("yearMonth", ym.toString());
            entry.put("label", ym.getMonth().name().substring(0, 3) + " " + ym.getYear());
            entry.put("salaries", monthSalaries);
            entry.put("debtPayment", monthDebtPayment);
            entry.put("bills", monthBills);
            entry.put("activeDebts", activeDebts);
            entry.put("monthlyNet", monthNet);
            entry.put("cumulativeSavings", cumulativeSavings);
            entry.put("projectedTotalSavings", projectedTotalSavings);
            entries.add(entry);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("startingSavings", startingSavings);
        result.put("entries", entries);
        return result;
    }
}
