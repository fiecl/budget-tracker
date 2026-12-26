package com.budget.app.repository;

import com.budget.app.entity.Salary;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface SalaryRepository extends JpaRepository<Salary, Long> {
    /** Salaries that were effective for ANY part of the given date range.
     *  NULL effectiveFrom = "always has been active" (legacy records included). */
    @Query("SELECT s FROM Salary s WHERE " +
           "(s.effectiveFrom IS NULL OR s.effectiveFrom <= :end) AND " +
           "(s.effectiveTo IS NULL OR s.effectiveTo >= :start)")
    List<Salary> findActiveForDateRange(@Param("start") LocalDate start, @Param("end") LocalDate end);
}
