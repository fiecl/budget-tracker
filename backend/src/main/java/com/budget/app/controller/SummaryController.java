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
import com.budget.app.service.CurrentUserService;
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
    private final CurrentUserService currentUser;

    @GetMapping
    public Map<String, Object> summary() {
        Long uid = currentUser.getUserId();
        YearMonth ym = YearMonth.now();
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        List<Salary> activeSalaries = salaryRepo.findActiveForDateRange(uid, start, end);
        BigDecimal totalSalaries = activeSalaries.stream()
                .map(s -> s.getAmount() == null ? BigDecimal.ZERO : s.getAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        final LocalDate monthStart = start;
        var debts = debtRepo.findAllByUserId(uid);

        // Planned debt payment per debt this month (for anti-double-count)
        Map<Long, BigDecimal> plannedDebtPayment = new HashMap<>();
        for (var d : debts) {
            if (d.getAmount() == null || d.getEndDate() == null || !d.getEndDate().isAfter(monthStart)) continue;
            if (d.getFirstActiveMonth() != null && d.getFirstActiveMonth().isAfter(monthStart)) continue;
            plannedDebtPayment.put(d.getId(), d.getAmount());
        }

        List<Expense> monthExpenses = expenseRepo.findByUserIdAndExpenseDateBetweenOrderByExpenseDateDesc(uid, start, end);
        List<MonthlyBill> activeBills = billRepo.findActiveForDateRange(uid, start, end);

        Map<Long, BigDecimal> linkedSpendByBill = monthExpenses.stream()
                .filter(e -> e.getMonthlyBillId() != null)
                .collect(Collectors.groupingBy(
                        Expense::getMonthlyBillId,
                        Collectors.reducing(BigDecimal.ZERO,
                                e -> e.getAmount() == null ? BigDecimal.ZERO : e.getAmount(),
                                BigDecimal::add)
                ));

        Map<Long, BigDecimal> linkedSpendByDebt = monthExpenses.stream()
                .filter(e -> e.getDebtId() != null)
                .collect(Collectors.groupingBy(
                        Expense::getDebtId,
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

        // Effective debt = max(planned payment, linked expenses) per debt
        BigDecimal totalMonthlyDebt = BigDecimal.ZERO;
        for (Map.Entry<Long, BigDecimal> entry : plannedDebtPayment.entrySet()) {
            BigDecimal budget = entry.getValue();
            BigDecimal linked = linkedSpendByDebt.getOrDefault(entry.getKey(), BigDecimal.ZERO);
            totalMonthlyDebt = totalMonthlyDebt.add(budget.max(linked));
        }

        BigDecimal unlinkedExpenses = monthExpenses.stream()
                .filter(e -> e.getMonthlyBillId() == null && e.getDebtId() == null)
                .map(e -> e.getAmount() == null ? BigDecimal.ZERO : e.getAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal plannedMonthlyBills = activeBills.stream()
                .map(b -> b.getAmount() == null ? BigDecimal.ZERO : b.getAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalSavings = txnRepo.computeTotalBalance(uid);
        if (totalSavings == null) totalSavings = BigDecimal.ZERO;

        BigDecimal monthlyNet = totalSalaries
                .subtract(totalMonthlyDebt)
                .subtract(effectiveMonthlyBills)
                .subtract(unlinkedExpenses);

        Map<String, BigDecimal> savingsByBank = new HashMap<>();
        for (Saving s : savingRepo.findAllByUserId(uid)) {
            BigDecimal bal = txnRepo.computeBalance(s.getId(), uid);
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
