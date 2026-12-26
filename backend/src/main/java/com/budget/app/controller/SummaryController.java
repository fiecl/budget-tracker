package com.budget.app.controller;

import com.budget.app.entity.Expense;
import com.budget.app.entity.MonthlyBill;
import com.budget.app.entity.Salary;
import com.budget.app.entity.Saving;
import com.budget.app.repository.DebtRepository;
import com.budget.app.repository.ExpenseRepository;
import com.budget.app.repository.MonthlyBillRepository;
import com.budget.app.repository.SalaryRepository;
import com.budget.app.repository.SavingRepository;
import com.budget.app.repository.SavingTransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/summary")
@RequiredArgsConstructor
public class SummaryController {
    private final DebtRepository debtRepo;
    private final SalaryRepository salaryRepo;
    private final SavingRepository savingRepo;
    private final MonthlyBillRepository billRepo;
    private final ExpenseRepository expenseRepo;
    private final SavingTransactionRepository txnRepo;

    @GetMapping
    public Map<String, Object> summary() {
        YearMonth ym = YearMonth.now();
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        List<Salary> activeSalaries = salaryRepo.findActiveForDateRange(start, end);
        BigDecimal totalSalaries = activeSalaries.stream()
                .map(s -> s.getAmount() == null ? BigDecimal.ZERO : s.getAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // Debt active for THIS month if firstActiveMonth <= start < endDate
        final LocalDate monthStart = start;
        BigDecimal totalMonthlyDebt = debtRepo.findAll().stream()
                .map(d -> {
                    if (d.getAmount() == null || d.getEndDate() == null || !d.getEndDate().isAfter(monthStart)) {
                        return BigDecimal.ZERO;
                    }
                    if (d.getFirstActiveMonth() != null && d.getFirstActiveMonth().isAfter(monthStart)) {
                        return BigDecimal.ZERO;
                    }
                    return d.getAmount();
                })
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<Expense> monthExpenses = expenseRepo.findByExpenseDateBetweenOrderByExpenseDateDesc(start, end);
        List<MonthlyBill> activeBills = billRepo.findActiveForDateRange(start, end);

        Map<Long, BigDecimal> linkedSpendByBill = monthExpenses.stream()
                .filter(e -> e.getMonthlyBillId() != null)
                .collect(Collectors.groupingBy(
                        Expense::getMonthlyBillId,
                        Collectors.reducing(BigDecimal.ZERO,
                                e -> e.getAmount() == null ? BigDecimal.ZERO : e.getAmount(),
                                BigDecimal::add)
                ));

        BigDecimal effectiveMonthlyBills = BigDecimal.ZERO;
        for (MonthlyBill b : activeBills) {
            BigDecimal budget = b.getAmount() == null ? BigDecimal.ZERO : b.getAmount();
            BigDecimal linked = linkedSpendByBill.getOrDefault(b.getId(), BigDecimal.ZERO);
            effectiveMonthlyBills = effectiveMonthlyBills.add(budget.max(linked));
        }

        BigDecimal unlinkedExpenses = monthExpenses.stream()
                .filter(e -> e.getMonthlyBillId() == null)
                .map(e -> e.getAmount() == null ? BigDecimal.ZERO : e.getAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal plannedMonthlyBills = activeBills.stream()
                .map(b -> b.getAmount() == null ? BigDecimal.ZERO : b.getAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // Savings now computed from transactions
        BigDecimal totalSavings = txnRepo.computeTotalBalance();
        if (totalSavings == null) totalSavings = BigDecimal.ZERO;

        BigDecimal monthlyNet = totalSalaries
                .subtract(totalMonthlyDebt)
                .subtract(effectiveMonthlyBills)
                .subtract(unlinkedExpenses);

        // Per-bank: sum each saving's computed balance
        Map<String, BigDecimal> savingsByBank = new HashMap<>();
        for (Saving s : savingRepo.findAll()) {
            BigDecimal bal = txnRepo.computeBalance(s.getId());
            if (bal == null) bal = BigDecimal.ZERO;
            savingsByBank.merge(s.getBankName(), bal, BigDecimal::add);
        }

        Map<String, Object> out = new HashMap<>();
        out.put("totalSalaries", totalSalaries);
        out.put("totalMonthlyDebt", totalMonthlyDebt);
        out.put("totalMonthlyBills", effectiveMonthlyBills);
        out.put("plannedMonthlyBills", plannedMonthlyBills);
        out.put("unlinkedExpenses", unlinkedExpenses);
        out.put("totalSavings", totalSavings);
        out.put("monthlyNetSavings", monthlyNet);
        out.put("savingsByBank", savingsByBank);
        return out;
    }
}
