package com.budget.app.controller;

import com.budget.app.entity.Debt;
import com.budget.app.repository.DebtRepository;
import com.budget.app.repository.ExpenseRepository;
import com.budget.app.service.CurrentUserService;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

@RestController
@RequestMapping("/api/debts")
@RequiredArgsConstructor
public class DebtController {
    private final DebtRepository repo;
    private final ExpenseRepository expenseRepo;
    private final CurrentUserService currentUser;

    public static LocalDate computeFirstActiveMonth() {
        return LocalDate.now().withDayOfMonth(1).plusMonths(1);
    }

    public static LocalDate computeEndDate(int remainingMonths) {
        return computeFirstActiveMonth().plusMonths(Math.max(0, remainingMonths));
    }

    public static int computeRemainingMonths(Debt d) {
        if (d.getEndDate() == null) return 0;
        LocalDate today = LocalDate.now().withDayOfMonth(1);
        LocalDate fam = d.getFirstActiveMonth();
        LocalDate startPoint = (fam != null && fam.isAfter(today)) ? fam : today;
        if (!d.getEndDate().isAfter(startPoint)) return 0;
        return (int) ChronoUnit.MONTHS.between(startPoint, d.getEndDate());
    }

    private Debt withLiveRemaining(Debt d) {
        d.setRemainingMonths(computeRemainingMonths(d));
        return d;
    }

    @GetMapping
    public List<Debt> all() {
        return repo.findAllByUserId(currentUser.getUserId()).stream()
                .map(this::withLiveRemaining).toList();
    }

    @PostMapping
    public Debt create(@Valid @RequestBody Debt d) {
        d.setUserId(currentUser.getUserId());
        d.setId(null);
        int rm = d.getRemainingMonths() == null ? 0 : d.getRemainingMonths();
        d.setFirstActiveMonth(computeFirstActiveMonth());
        d.setEndDate(computeEndDate(rm));
        return withLiveRemaining(repo.save(d));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Debt> update(@PathVariable Long id, @Valid @RequestBody Debt d) {
        Long uid = currentUser.getUserId();
        return repo.findByIdAndUserId(id, uid).map(existing -> {
            existing.setName(d.getName());
            existing.setAmount(d.getAmount());
            existing.setCategory(d.getCategory());
            if (d.getRemainingMonths() != null) {
                existing.setRemainingMonths(d.getRemainingMonths());
                existing.setFirstActiveMonth(computeFirstActiveMonth());
                existing.setEndDate(computeEndDate(d.getRemainingMonths()));
            }
            return ResponseEntity.ok(withLiveRemaining(repo.save(existing)));
        }).orElse(ResponseEntity.notFound().build());
    }

    @Transactional
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Long uid = currentUser.getUserId();
        return repo.findByIdAndUserId(id, uid).map(d -> {
            // Unlink any adhoc expenses that pointed to this debt (so they survive as plain expenses)
            expenseRepo.unlinkFromDebtForUser(id, uid);
            repo.delete(d);
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }
}
