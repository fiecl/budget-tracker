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

    /** Optional link to a MonthlyBill — when set, this expense counts toward that bill's budget
     *  instead of being added on top (prevents double-counting). */
    @Column(name = "monthly_bill_id")
    private Long monthlyBillId;
}
