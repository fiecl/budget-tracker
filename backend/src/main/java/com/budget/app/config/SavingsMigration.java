package com.budget.app.config;

import com.budget.app.entity.Saving;
import com.budget.app.entity.SavingTransaction;
import com.budget.app.entity.TransactionType;
import com.budget.app.repository.SavingRepository;
import com.budget.app.repository.SavingTransactionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;

@Slf4j
@Configuration
@RequiredArgsConstructor
public class SavingsMigration {

    /** On startup, convert legacy Saving.amount values into "Initial balance" transactions.
     *  Idempotent: if a saving already has at least one transaction, it's skipped.
     *  Runs AFTER DataOwnershipMigration so parent savings already have a user_id. */
    @Bean
    @Order(10)
    public ApplicationRunner migrateLegacySavings(SavingRepository savingRepo,
                                                   SavingTransactionRepository txnRepo) {
        return args -> doMigration(savingRepo, txnRepo);
    }

    @Transactional
    void doMigration(SavingRepository savingRepo, SavingTransactionRepository txnRepo) {
        int migrated = 0;
        for (Saving s : savingRepo.findAll()) {
            if (s.getAmount() != null && s.getAmount().compareTo(BigDecimal.ZERO) > 0
                    && !txnRepo.existsBySavingId(s.getId())) {
                SavingTransaction init = SavingTransaction.builder()
                        .userId(s.getUserId())   // inherit from parent saving
                        .savingId(s.getId())
                        .type(TransactionType.DEPOSIT)
                        .amount(s.getAmount())
                        .transactionDate(LocalDate.now())
                        .note("Initial balance (migrated)")
                        .build();
                txnRepo.save(init);
                s.setAmount(BigDecimal.ZERO);
                savingRepo.save(s);
                migrated++;
            }
        }
        if (migrated > 0) log.info("Migrated {} legacy savings balance(s) into initial transactions", migrated);
    }
}
