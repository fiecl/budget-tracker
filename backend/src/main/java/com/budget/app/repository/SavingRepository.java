package com.budget.app.repository;

import com.budget.app.entity.Saving;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SavingRepository extends JpaRepository<Saving, Long> {
    List<Saving> findAllByUserId(Long userId);
    Optional<Saving> findByIdAndUserId(Long id, Long userId);
    boolean existsByIdAndUserId(Long id, Long userId);
}
