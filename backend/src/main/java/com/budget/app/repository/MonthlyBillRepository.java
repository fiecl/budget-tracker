package com.budget.app.repository;

import com.budget.app.entity.MonthlyBill;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface MonthlyBillRepository extends JpaRepository<MonthlyBill, Long> {

    List<MonthlyBill> findAllByUserId(Long userId);
    Optional<MonthlyBill> findByIdAndUserId(Long id, Long userId);
    boolean existsByIdAndUserId(Long id, Long userId);

    @Query("SELECT b FROM MonthlyBill b WHERE b.userId = :userId AND " +
           "(b.effectiveFrom IS NULL OR b.effectiveFrom <= :end) AND " +
           "(b.effectiveTo IS NULL OR b.effectiveTo >= :start)")
    List<MonthlyBill> findActiveForDateRange(
            @Param("userId") Long userId,
            @Param("start") LocalDate start,
            @Param("end") LocalDate end);
}
