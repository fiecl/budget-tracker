package com.budget.app.repository;

import com.budget.app.entity.SavingTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;

public interface SavingTransactionRepository extends JpaRepository<SavingTransaction, Long> {
    List<SavingTransaction> findBySavingIdOrderByTransactionDateDescIdDesc(Long savingId);

    boolean existsBySavingId(Long savingId);

    /** Deposits minus withdrawals for a single saving account. */
    @Query("SELECT COALESCE(SUM(CASE WHEN t.type = com.budget.app.entity.TransactionType.DEPOSIT " +
           "THEN t.amount ELSE -t.amount END), 0) FROM SavingTransaction t WHERE t.savingId = :savingId")
    BigDecimal computeBalance(@Param("savingId") Long savingId);

    /** Total across all savings. */
    @Query("SELECT COALESCE(SUM(CASE WHEN t.type = com.budget.app.entity.TransactionType.DEPOSIT " +
           "THEN t.amount ELSE -t.amount END), 0) FROM SavingTransaction t")
    BigDecimal computeTotalBalance();

    List<SavingTransaction> findByTransferGroupId(String transferGroupId);

    @Modifying
    void deleteBySavingId(Long savingId);
}
