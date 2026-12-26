package com.budget.app.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "salaries")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Salary {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank
    @Column(nullable = false)
    private String source;

    @NotNull
    @DecimalMin("0.0")
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal amount;

    @Column(name = "bank_name")
    private String bankName;

    /** When this salary record became effective. NULL = effective from the beginning of time
     *  (used for records created before versioning was introduced, treated as always active). */
    @Column(name = "effective_from")
    private LocalDate effectiveFrom;

    /** When this salary record stopped being effective. NULL = still active. */
    @Column(name = "effective_to")
    private LocalDate effectiveTo;
}
