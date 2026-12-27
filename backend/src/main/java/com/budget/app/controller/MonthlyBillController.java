package com.budget.app.controller;

import com.budget.app.entity.MonthlyBill;
import com.budget.app.repository.ExpenseRepository;
import com.budget.app.repository.MonthlyBillRepository;
import com.budget.app.service.CurrentUserService;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/monthly-bills")
@RequiredArgsConstructor
public class MonthlyBillController {
    private final MonthlyBillRepository repo;
    private final ExpenseRepository expenseRepo;
    private final CurrentUserService currentUser;

    @GetMapping
    public List<MonthlyBill> all() {
        return repo.findAllByUserId(currentUser.getUserId());
    }

    @PostMapping
    public MonthlyBill create(@Valid @RequestBody MonthlyBill b) {
        b.setUserId(currentUser.getUserId());
        b.setId(null);
        if (b.getEffectiveFrom() == null) {
            b.setEffectiveFrom(LocalDate.now().withDayOfMonth(1));
        }
        return repo.save(b);
    }

    @PutMapping("/{id}")
    public ResponseEntity<MonthlyBill> update(@PathVariable Long id, @Valid @RequestBody MonthlyBill b) {
        Long uid = currentUser.getUserId();
        return repo.findByIdAndUserId(id, uid).map(existing -> {
            existing.setName(b.getName());
            existing.setAmount(b.getAmount());
            existing.setCategory(b.getCategory());
            if (b.getEffectiveFrom() != null) existing.setEffectiveFrom(b.getEffectiveFrom());
            if (b.getEffectiveTo() != null) existing.setEffectiveTo(b.getEffectiveTo());
            return ResponseEntity.ok(repo.save(existing));
        }).orElse(ResponseEntity.notFound().build());
    }

    /** Create a new effective-date version of a monthly bill.
     *  Deliberately NOT @Valid — inherits name/category from the existing record; we
     *  only need amount + optional effectiveFrom from the request body. Manual
     *  validation below covers that. */
    @Transactional
    @PostMapping("/{id}/version")
    public ResponseEntity<?> createVersion(@PathVariable Long id, @RequestBody MonthlyBill newRecord) {
        Long uid = currentUser.getUserId();
        if (newRecord.getAmount() == null || newRecord.getAmount().compareTo(java.math.BigDecimal.ZERO) < 0) {
            return ResponseEntity.badRequest().body(java.util.Map.of("error", "Amount is required and must be non-negative"));
        }
        return repo.findByIdAndUserId(id, uid).<ResponseEntity<?>>map(old -> {
            LocalDate effectiveFrom = newRecord.getEffectiveFrom() != null
                    ? newRecord.getEffectiveFrom()
                    : LocalDate.now().withDayOfMonth(1);

            old.setEffectiveTo(effectiveFrom.minusDays(1));
            repo.save(old);

            MonthlyBill version = MonthlyBill.builder()
                    .userId(uid)
                    .name(old.getName())
                    .category(old.getCategory())
                    .amount(newRecord.getAmount())
                    .effectiveFrom(effectiveFrom)
                    .effectiveTo(null)
                    .build();
            return ResponseEntity.ok(repo.save(version));
        }).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @Transactional
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Long uid = currentUser.getUserId();
        return repo.findByIdAndUserId(id, uid).map(b -> {
            expenseRepo.unlinkFromBillForUser(id, uid);
            repo.delete(b);
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }
}
