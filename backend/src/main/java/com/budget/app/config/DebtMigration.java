package com.budget.app.config;

import com.budget.app.controller.DebtController;
import com.budget.app.entity.Debt;
import com.budget.app.repository.DebtRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Configuration
public class DebtMigration {

    /** On startup, for any debt that has a legacy remainingMonths but no endDate,
     *  compute endDate from today + remainingMonths and save. Idempotent. */
    @Bean
    public ApplicationRunner migrateLegacyDebts(DebtRepository debtRepo) {
        return args -> doMigration(debtRepo);
    }

    @Transactional
    void doMigration(DebtRepository debtRepo) {
        int migrated = 0;
        for (Debt d : debtRepo.findAll()) {
            // Only migrate debts that haven't been touched by the new semantic yet
            if (d.getFirstActiveMonth() == null && d.getRemainingMonths() != null && d.getRemainingMonths() > 0) {
                d.setFirstActiveMonth(DebtController.computeFirstActiveMonth());
                d.setEndDate(DebtController.computeEndDate(d.getRemainingMonths()));
                debtRepo.save(d);
                migrated++;
            }
        }
        if (migrated > 0) log.info("Migrated {} debt(s) to firstActiveMonth-based model", migrated);
    }
}
