package com.budget.app.repository;

import com.budget.app.entity.Expense;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface ExpenseRepository extends JpaRepository<Expense, Long> {
    List<Expense> findByExpenseDateBetweenOrderByExpenseDateDesc(LocalDate start, LocalDate end);
    List<Expense> findAllByOrderByExpenseDateDesc();

    /** Null-out link on all expenses pointing to this bill — called when the bill is deleted
     *  so linked expenses survive as plain (unlinked) adhoc entries. */
    @Modifying
    @Query("update Expense e set e.monthlyBillId = null where e.monthlyBillId = :billId")
    int unlinkFromBill(@Param("billId") Long billId);
}
