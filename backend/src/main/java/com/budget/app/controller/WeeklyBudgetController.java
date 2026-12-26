package com.budget.app.controller;

import com.budget.app.entity.WeeklyBudget;
import com.budget.app.repository.WeeklyBudgetRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;

/** Singleton weekly budget — one row total, used to compare actual expenses to target. */
@RestController
@RequestMapping("/api/weekly-budget")
@RequiredArgsConstructor
public class WeeklyBudgetController {
    private final WeeklyBudgetRepository repo;

    @GetMapping
    public WeeklyBudget get() {
        return repo.findAll().stream().findFirst().orElseGet(() -> {
            WeeklyBudget b = WeeklyBudget.builder().amount(BigDecimal.ZERO).build();
            return repo.save(b);
        });
    }

    @PutMapping
    public WeeklyBudget update(@Valid @RequestBody WeeklyBudget b) {
        WeeklyBudget existing = get();
        existing.setAmount(b.getAmount());
        return repo.save(existing);
    }
}
