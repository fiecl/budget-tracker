package com.budget.app.entity;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "debts")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Debt {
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

    /** Stored column (legacy). We keep writing to this for backward-compat and read-after-write,
     *  but the TRUTH is `endDate`. On GET responses, controllers overwrite this field in-memory
     *  with the live value computed from endDate. */
    @Column(name = "remaining_months")
    private Integer remainingMonths;

    @NotBlank
    @Column(nullable = false)
    private String category;

    /** First day of the first month where this debt is no longer active.
     *  E.g. create Dec 26 with remainingMonths=1 → firstActiveMonth=Jan 1, endDate=Feb 1
     *  (debt active Jan only). */
    @Column(name = "end_date")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private LocalDate endDate;

    /** First day of the first month this debt has an active payment.
     *  On create/update, defaults to (today's month + 1). Legacy/null means "always active since forever". */
    @Column(name = "first_active_month")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private LocalDate firstActiveMonth;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private Instant createdAt;
}
