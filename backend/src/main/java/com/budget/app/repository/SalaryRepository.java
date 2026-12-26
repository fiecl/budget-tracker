package com.budget.app.repository;

import com.budget.app.entity.Salary;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface SalaryRepository extends JpaRepository<Salary, Long> {

    List<Salary> findAllByUserId(Long userId);

    Optional<Salary> findByIdAndUserId(Long id, Long userId);

    boolean existsByIdAndUserId(Long id, Long userId);

    @Query("SELECT s FROM Salary s WHERE s.userId = :userId AND " +
           "(s.effectiveFrom IS NULL OR s.effectiveFrom <= :end) AND " +
           "(s.effectiveTo IS NULL OR s.effectiveTo >= :start)")
    List<Salary> findActiveForDateRange(
            @Param("userId") Long userId,
            @Param("start") LocalDate start,
            @Param("end") LocalDate end);
}
