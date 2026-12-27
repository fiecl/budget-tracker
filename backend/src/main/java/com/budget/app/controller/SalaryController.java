package com.budget.app.controller;

import com.budget.app.entity.Salary;
import com.budget.app.repository.SalaryRepository;
import com.budget.app.service.CurrentUserService;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/salaries")
@RequiredArgsConstructor
public class SalaryController {
    private final SalaryRepository repo;
    private final CurrentUserService currentUser;

    @GetMapping
    public List<Salary> all() {
        return repo.findAllByUserId(currentUser.getUserId());
    }

    @PostMapping
    public Salary create(@Valid @RequestBody Salary s) {
        s.setUserId(currentUser.getUserId());
        s.setId(null);
        if (s.getEffectiveFrom() == null) {
            s.setEffectiveFrom(LocalDate.now().withDayOfMonth(1));
        }
        return repo.save(s);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Salary> update(@PathVariable Long id, @Valid @RequestBody Salary s) {
        Long uid = currentUser.getUserId();
        return repo.findByIdAndUserId(id, uid).map(existing -> {
            existing.setSource(s.getSource());
            existing.setAmount(s.getAmount());
            existing.setBankName(s.getBankName());
            if (s.getEffectiveFrom() != null) existing.setEffectiveFrom(s.getEffectiveFrom());
            if (s.getEffectiveTo() != null) existing.setEffectiveTo(s.getEffectiveTo());
            return ResponseEntity.ok(repo.save(existing));
        }).orElse(ResponseEntity.notFound().build());
    }

    /** Create a new effective-date version of a salary record.
     *  Deliberately NOT @Valid — the request body only needs to supply `amount` and
     *  optionally `effectiveFrom`. The version's source/bankName are inherited from
     *  the existing record, so we skip full-entity bean validation (which would
     *  otherwise reject empty source). Manual validation of what we actually need
     *  is done below. */
    @Transactional
    @PostMapping("/{id}/version")
    public ResponseEntity<?> createVersion(@PathVariable Long id, @RequestBody Salary newRecord) {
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

            Salary version = Salary.builder()
                    .userId(uid)
                    .source(old.getSource())
                    .bankName(old.getBankName())
                    .amount(newRecord.getAmount())
                    .effectiveFrom(effectiveFrom)
                    .effectiveTo(null)
                    .build();
            return ResponseEntity.ok(repo.save(version));
        }).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Long uid = currentUser.getUserId();
        return repo.findByIdAndUserId(id, uid).map(s -> {
            repo.delete(s);
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }
}
