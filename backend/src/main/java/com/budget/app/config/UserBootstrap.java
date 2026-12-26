package com.budget.app.config;

import com.budget.app.entity.User;
import com.budget.app.repository.UserRepository;
import com.budget.app.service.CategorySeeder;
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
 * - Seeds default categories for sakitenma on first run too.
 * - No existing budget tables are touched here.
 */
@Component
@Order(1)
@Slf4j
public class UserBootstrap implements CommandLineRunner {

    private static final String SEED_USERNAME = "sakitenma";
    private static final String SEED_PASSWORD = "sakitenma";

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final CategorySeeder categorySeeder;

    public UserBootstrap(UserRepository users, PasswordEncoder encoder, CategorySeeder categorySeeder) {
        this.users = users;
        this.encoder = encoder;
        this.categorySeeder = categorySeeder;
    }

    @Override
    public void run(String... args) {
        User existing = users.findByUsername(SEED_USERNAME).orElse(null);
        if (existing != null) {
            log.info("[UserBootstrap] Seed user '{}' already exists.", SEED_USERNAME);
            // Idempotent: also seed defaults if sakitenma somehow has no categories yet
            categorySeeder.seedIfEmpty(existing.getId());
            return;
        }
        User u = User.builder()
                .username(SEED_USERNAME)
                .passwordHash(encoder.encode(SEED_PASSWORD))
                .build();
        u = users.save(u);
        log.info("[UserBootstrap] Created seed user '{}' (id={}).", u.getUsername(), u.getId());
        categorySeeder.seedIfEmpty(u.getId());
    }
}
