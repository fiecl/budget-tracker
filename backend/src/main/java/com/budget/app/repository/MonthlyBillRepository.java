package com.budget.app.repository;

import com.budget.app.entity.MonthlyBill;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface MonthlyBillRepository extends JpaRepository<MonthlyBill, Long> {
    /** Bills effective for ANY part of the given date range.
     *  NULL effectiveFrom = "always active" (legacy records included). */
    @Query("SELECT b FROM MonthlyBill b WHERE " +
           "(b.effectiveFrom IS NULL OR b.effectiveFrom <= :end) AND " +
           "(b.effectiveTo IS NULL OR b.effectiveTo >= :start)")
    List<MonthlyBill> findActiveForDateRange(@Param("start") LocalDate start, @Param("end") LocalDate end);
}
