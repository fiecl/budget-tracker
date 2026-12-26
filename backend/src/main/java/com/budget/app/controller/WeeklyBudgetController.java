package com.budget.app.controller;

import com.budget.app.entity.WeeklyBudget;
import com.budget.app.repository.WeeklyBudgetRepository;
import com.budget.app.service.CurrentUserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;

/** Per-user weekly budget. One row per user. */
@RestController
@RequestMapping("/api/weekly-budget")
@RequiredArgsConstructor
public class WeeklyBudgetController {
    private final WeeklyBudgetRepository repo;
    private final CurrentUserService currentUser;

    @GetMapping
    public WeeklyBudget get() {
        Long uid = currentUser.getUserId();
        return repo.findFirstByUserId(uid).orElseGet(() -> {
            WeeklyBudget b = WeeklyBudget.builder()
                    .userId(uid)
                    .amount(BigDecimal.ZERO)
                    .build();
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
