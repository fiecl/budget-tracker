package com.budget.app.repository;

import com.budget.app.entity.SavingTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface SavingTransactionRepository extends JpaRepository<SavingTransaction, Long> {

    List<SavingTransaction> findBySavingIdAndUserIdOrderByTransactionDateDescIdDesc(Long savingId, Long userId);

    /** All transactions for a user, newest first — powers the Transaction History page. */
    List<SavingTransaction> findAllByUserIdOrderByTransactionDateDescIdDesc(Long userId);

    Optional<SavingTransaction> findByIdAndUserId(Long id, Long userId);

    /** Non-user-scoped — used by legacy SavingsMigration which runs after ownership claim. */
    boolean existsBySavingId(Long savingId);

    /** Balance for a single savings account scoped to the owning user. */
    @Query("SELECT COALESCE(SUM(CASE WHEN t.type = com.budget.app.entity.TransactionType.DEPOSIT " +
           "THEN t.amount ELSE -t.amount END), 0) FROM SavingTransaction t " +
           "WHERE t.savingId = :savingId AND t.userId = :userId")
    BigDecimal computeBalance(@Param("savingId") Long savingId, @Param("userId") Long userId);

    /** Total across all this user's savings. */
    @Query("SELECT COALESCE(SUM(CASE WHEN t.type = com.budget.app.entity.TransactionType.DEPOSIT " +
           "THEN t.amount ELSE -t.amount END), 0) FROM SavingTransaction t WHERE t.userId = :userId")
    BigDecimal computeTotalBalance(@Param("userId") Long userId);

    List<SavingTransaction> findByTransferGroupIdAndUserId(String transferGroupId, Long userId);

    @Modifying
    @Query("DELETE FROM SavingTransaction t WHERE t.savingId = :savingId AND t.userId = :userId")
    void deleteBySavingIdAndUserId(@Param("savingId") Long savingId, @Param("userId") Long userId);
}
