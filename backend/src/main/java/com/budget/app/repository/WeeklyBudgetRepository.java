package com.budget.app.repository;

import com.budget.app.entity.WeeklyBudget;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface WeeklyBudgetRepository extends JpaRepository<WeeklyBudget, Long> {
    Optional<WeeklyBudget> findFirstByUserId(Long userId);
}
