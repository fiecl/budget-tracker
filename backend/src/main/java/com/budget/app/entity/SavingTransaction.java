package com.budget.app.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "saving_transactions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SavingTransaction {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private Long userId;

    /** Controller sets this from the URL path (/api/savings/{savingId}/transactions),
     *  so it's intentionally NOT @NotNull on the entity to avoid Bean Validation
     *  rejecting the request body before the controller can populate it. The DB
     *  column is still nullable=false for integrity. */
    @Column(name = "saving_id", nullable = false)
    private Long savingId;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TransactionType type;

    @NotNull
    @DecimalMin("0.0")
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal amount;

    @NotNull
    @Column(name = "transaction_date", nullable = false)
    private LocalDate transactionDate;

    @Column(length = 500)
    private String note;

    @Column(name = "transfer_group_id", length = 40)
    private String transferGroupId;

    /** Reverse link: if this withdrawal was auto-created from an Expense, this holds that expense's id.
     *  NULL for standalone deposits/withdrawals and for transfers. */
    @Column(name = "source_expense_id")
    private Long sourceExpenseId;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private Instant createdAt;
}
