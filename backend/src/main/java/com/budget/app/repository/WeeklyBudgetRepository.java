package com.budget.app.repository;

import com.budget.app.entity.WeeklyBudget;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WeeklyBudgetRepository extends JpaRepository<WeeklyBudget, Long> {}
