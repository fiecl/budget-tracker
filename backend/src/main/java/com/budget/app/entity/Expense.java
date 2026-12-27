package com.budget.app.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "expenses")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Expense {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private Long userId;

    @NotBlank
    @Column(nullable = false)
    private String name;

    @NotNull
    @DecimalMin("0.0")
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal amount;

    @NotBlank
    @Column(nullable = false)
    private String category;

    @NotNull
    @Column(name = "expense_date", nullable = false)
    private LocalDate expenseDate;

    @Column(name = "monthly_bill_id")
    private Long monthlyBillId;

    /** Optional link to a Debt — when set, this expense counts against that debt's
     *  monthly payment instead of being added on top (prevents double-counting with
     *  the planned debt amount, same behavior as monthlyBillId). */
    @Column(name = "debt_id")
    private Long debtId;

    /** Optional: which Savings account this expense is deducted from.
     *  When set, a matching Withdrawal SavingTransaction is auto-created
     *  so Total Savings reflects the real bank balance. */
    @Column(name = "saving_id")
    private Long savingId;

    /** Internal: id of the auto-created SavingTransaction, so we can sync/delete it. */
    @Column(name = "linked_transaction_id")
    private Long linkedTransactionId;
}
