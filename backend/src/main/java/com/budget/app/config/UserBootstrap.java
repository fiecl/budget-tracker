package com.budget.app.config;

import com.budget.app.entity.User;
import com.budget.app.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Creates the initial `sakitenma` user on first boot so the existing data
 * in the Postgres volume stays accessible after the auth layer is added.
 *
 * - Runs at startup. Idempotent: if the user already exists, does nothing.
 * - No existing tables are touched here. All budget data (salaries, debts,
 *   bills, savings, expenses, transactions, weekly budget) stays in place.
 * - Password is BCrypt-hashed; the plain-text value is never stored.
 */
@Component
@Order(1)
@Slf4j
public class UserBootstrap implements CommandLineRunner {

    private static final String SEED_USERNAME = "sakitenma";
    private static final String SEED_PASSWORD = "sakitenma";

    private final UserRepository users;
    private final PasswordEncoder encoder;

    public UserBootstrap(UserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    @Override
    public void run(String... args) {
        if (users.existsByUsername(SEED_USERNAME)) {
            log.info("[UserBootstrap] Seed user '{}' already exists — skipping.", SEED_USERNAME);
            return;
        }
        User u = User.builder()
                .username(SEED_USERNAME)
                .passwordHash(encoder.encode(SEED_PASSWORD))
                .build();
        users.save(u);
        log.info("[UserBootstrap] Created seed user '{}' (id={}). Your existing data is now accessible under this login.",
                u.getUsername(), u.getId());
    }
}
