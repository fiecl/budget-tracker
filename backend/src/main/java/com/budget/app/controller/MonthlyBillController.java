package com.budget.app.controller;

import com.budget.app.entity.MonthlyBill;
import com.budget.app.repository.ExpenseRepository;
import com.budget.app.repository.MonthlyBillRepository;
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

    @GetMapping
    public List<MonthlyBill> all() { return repo.findAll(); }

    @PostMapping
    public MonthlyBill create(@Valid @RequestBody MonthlyBill b) {
        if (b.getEffectiveFrom() == null) {
            b.setEffectiveFrom(LocalDate.now().withDayOfMonth(1));
        }
        return repo.save(b);
    }

    @PutMapping("/{id}")
    public ResponseEntity<MonthlyBill> update(@PathVariable Long id, @Valid @RequestBody MonthlyBill b) {
        return repo.findById(id).map(existing -> {
            existing.setName(b.getName());
            existing.setAmount(b.getAmount());
            existing.setCategory(b.getCategory());
            if (b.getEffectiveFrom() != null) existing.setEffectiveFrom(b.getEffectiveFrom());
            if (b.getEffectiveTo() != null) existing.setEffectiveTo(b.getEffectiveTo());
            return ResponseEntity.ok(repo.save(existing));
        }).orElse(ResponseEntity.notFound().build());
    }

    @Transactional
    @PostMapping("/{id}/version")
    public ResponseEntity<MonthlyBill> createVersion(@PathVariable Long id, @Valid @RequestBody MonthlyBill newRecord) {
        return repo.findById(id).map(old -> {
            LocalDate effectiveFrom = newRecord.getEffectiveFrom() != null
                    ? newRecord.getEffectiveFrom()
                    : LocalDate.now().withDayOfMonth(1);

            old.setEffectiveTo(effectiveFrom.minusDays(1));
            repo.save(old);

            MonthlyBill version = MonthlyBill.builder()
                    .name(old.getName())
                    .category(old.getCategory())
                    .amount(newRecord.getAmount())
                    .effectiveFrom(effectiveFrom)
                    .effectiveTo(null)
                    .build();
            return ResponseEntity.ok(repo.save(version));
        }).orElse(ResponseEntity.notFound().build());
    }

    /** HARD DELETE: fully removes the bill and unlinks any adhoc expenses that
     *  pointed to it (so they become plain expenses). Confirmation handled by the UI. */
    @Transactional
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!repo.existsById(id)) return ResponseEntity.notFound().build();
        expenseRepo.unlinkFromBill(id);
        repo.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
