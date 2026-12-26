package com.budget.app.config;

import com.budget.app.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * One-time backfill: any row whose user_id is NULL (i.e. created before the auth
 * layer existed) is assigned to the seed user `sakitenma`. This preserves the
 * user's existing budget data and gates it behind that login.
 *
 * Runs AFTER UserBootstrap (Order(2)). Idempotent: once all rows have a user_id,
 * subsequent runs are no-ops.
 *
 * NOTE: This never touches rows that already have a user_id, and it never
 * deletes anything. Safe to leave in the codebase indefinitely.
 */
@Component
@Order(2)
@Slf4j
public class DataOwnershipMigration implements CommandLineRunner {

    private static final String SEED_USERNAME = "sakitenma";

    private static final String[] TABLES = {
            "salaries",
            "debts",
            "monthly_bills",
            "savings",
            "saving_transactions",
            "expenses",
            "weekly_budget"
    };

    private final UserRepository users;
    private final JdbcTemplate jdbc;

    public DataOwnershipMigration(UserRepository users, JdbcTemplate jdbc) {
        this.users = users;
        this.jdbc = jdbc;
    }

    @Override
    public void run(String... args) {
        var seed = users.findByUsername(SEED_USERNAME).orElse(null);
        if (seed == null) {
            log.warn("[DataOwnershipMigration] Seed user '{}' not found — skipping backfill.", SEED_USERNAME);
            return;
        }
        Long seedId = seed.getId();

        int total = 0;
        for (String table : TABLES) {
            try {
                int updated = jdbc.update(
                        "UPDATE " + table + " SET user_id = ? WHERE user_id IS NULL",
                        seedId);
                if (updated > 0) {
                    log.info("[DataOwnershipMigration] Claimed {} row(s) in '{}' for user '{}' (id={}).",
                            updated, table, SEED_USERNAME, seedId);
                    total += updated;
                }
            } catch (Exception e) {
                // Table may not exist yet on a brand-new DB — that's fine, Hibernate will create it empty.
                log.debug("[DataOwnershipMigration] Could not update '{}': {}", table, e.getMessage());
            }
        }

        if (total == 0) {
            log.info("[DataOwnershipMigration] No unowned rows found — nothing to backfill.");
        } else {
            log.info("[DataOwnershipMigration] Backfill complete: {} row(s) assigned to '{}'.", total, SEED_USERNAME);
        }
    }
}
