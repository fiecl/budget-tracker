package com.budget.app.controller;

import com.budget.app.entity.Expense;
import com.budget.app.repository.ExpenseRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

@RestController
@RequestMapping("/api/expenses")
@RequiredArgsConstructor
public class ExpenseController {
    private final ExpenseRepository repo;

    @GetMapping
    public List<Expense> all(
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month) {
        if (year != null && month != null) {
            YearMonth ym = YearMonth.of(year, month);
            return repo.findByExpenseDateBetweenOrderByExpenseDateDesc(
                    ym.atDay(1), ym.atEndOfMonth());
        }
        return repo.findAllByOrderByExpenseDateDesc();
    }

    @PostMapping
    public Expense create(@Valid @RequestBody Expense e) {
        if (e.getExpenseDate() == null) e.setExpenseDate(LocalDate.now());
        return repo.save(e);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Expense> update(@PathVariable Long id, @Valid @RequestBody Expense e) {
        return repo.findById(id).map(existing -> {
            existing.setName(e.getName());
            existing.setAmount(e.getAmount());
            existing.setCategory(e.getCategory());
            existing.setExpenseDate(e.getExpenseDate());
            existing.setMonthlyBillId(e.getMonthlyBillId());
            return ResponseEntity.ok(repo.save(existing));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!repo.existsById(id)) return ResponseEntity.notFound().build();
        repo.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
