package com.budget.app.controller;

import com.budget.app.entity.Debt;
import com.budget.app.repository.DebtRepository;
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

    /** Compute the first day of the first month this debt is no longer active.
     *  Called when the user provides remainingMonths on create/update. */
    /** First day of the month AFTER today — the first month of future payments. */
    public static LocalDate computeFirstActiveMonth() {
        return LocalDate.now().withDayOfMonth(1).plusMonths(1);
    }

    /** First day of the first month this debt is no longer active.
     *  = firstActiveMonth + N (where N payments are due starting next month). */
    public static LocalDate computeEndDate(int remainingMonths) {
        return computeFirstActiveMonth().plusMonths(Math.max(0, remainingMonths));
    }

    /** Live "months left" = payments still ahead. 0 once debt is done.
     *  For a debt whose firstActiveMonth is in the future (just-added debts),
     *  counts from firstActiveMonth. For debts already active, counts from current month. */
    public static int computeRemainingMonths(Debt d) {
        if (d.getEndDate() == null) return 0;
        LocalDate today = LocalDate.now().withDayOfMonth(1);
        LocalDate fam = d.getFirstActiveMonth();
        LocalDate startPoint = (fam != null && fam.isAfter(today)) ? fam : today;
        if (!d.getEndDate().isAfter(startPoint)) return 0;
        return (int) ChronoUnit.MONTHS.between(startPoint, d.getEndDate());
    }

    /** Injects live remainingMonths into a Debt's in-memory field so the JSON response is accurate. */
    private Debt withLiveRemaining(Debt d) {
        d.setRemainingMonths(computeRemainingMonths(d));
        return d;
    }

    @GetMapping
    public List<Debt> all() {
        return repo.findAll().stream().map(this::withLiveRemaining).toList();
    }

    @PostMapping
    public Debt create(@Valid @RequestBody Debt d) {
        int rm = d.getRemainingMonths() == null ? 0 : d.getRemainingMonths();
        d.setFirstActiveMonth(computeFirstActiveMonth());
        d.setEndDate(computeEndDate(rm));
        Debt saved = repo.save(d);
        return withLiveRemaining(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Debt> update(@PathVariable Long id, @Valid @RequestBody Debt d) {
        return repo.findById(id).map(existing -> {
            existing.setName(d.getName());
            existing.setAmount(d.getAmount());
            existing.setCategory(d.getCategory());
            if (d.getRemainingMonths() != null) {
                existing.setRemainingMonths(d.getRemainingMonths());
                existing.setFirstActiveMonth(computeFirstActiveMonth());
                existing.setEndDate(computeEndDate(d.getRemainingMonths()));
            }
            Debt saved = repo.save(existing);
            return ResponseEntity.ok(withLiveRemaining(saved));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!repo.existsById(id)) return ResponseEntity.notFound().build();
        repo.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
