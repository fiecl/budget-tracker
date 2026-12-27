package com.budget.app.repository;

import com.budget.app.entity.Expense;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ExpenseRepository extends JpaRepository<Expense, Long> {

    List<Expense> findAllByUserIdOrderByExpenseDateDesc(Long userId);

    List<Expense> findByUserIdAndExpenseDateBetweenOrderByExpenseDateDesc(
            Long userId, LocalDate start, LocalDate end);

    Optional<Expense> findByIdAndUserId(Long id, Long userId);

    boolean existsByIdAndUserId(Long id, Long userId);

    /** Null-out link on all expenses of THIS user that point to the given bill. */
    @Modifying
    @Query("update Expense e set e.monthlyBillId = null " +
           "where e.monthlyBillId = :billId AND e.userId = :userId")
    int unlinkFromBillForUser(@Param("billId") Long billId, @Param("userId") Long userId);

    /** Null-out savings link on all expenses of THIS user that point to the given saving account. */
    @Modifying
    @Query("update Expense e set e.savingId = null, e.linkedTransactionId = null " +
           "where e.savingId = :savingId AND e.userId = :userId")
    int unlinkFromSavingForUser(@Param("savingId") Long savingId, @Param("userId") Long userId);

    /** Null-out debt link on all expenses of THIS user that point to the given debt. */
    @Modifying
    @Query("update Expense e set e.debtId = null " +
           "where e.debtId = :debtId AND e.userId = :userId")
    int unlinkFromDebtForUser(@Param("debtId") Long debtId, @Param("userId") Long userId);
}
