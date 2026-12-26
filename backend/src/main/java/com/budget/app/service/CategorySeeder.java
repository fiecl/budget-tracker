package com.budget.app.service;

import com.budget.app.entity.Category;
import com.budget.app.entity.CategoryType;
import com.budget.app.repository.CategoryRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

/**
 * Seeds a sensible default set of categories for a newly-created user,
 * matching the hardcoded dropdowns the app has shipped with.
 *
 * Called from UserBootstrap (for the seed user) and AuthController#register
 * (for any new account). Safe to call again — skips if the user already
 * has any categories.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class CategorySeeder {

    private final CategoryRepository repo;

    private static final Map<CategoryType, List<String>> DEFAULTS = Map.of(
            CategoryType.EXPENSE, List.of(
                    "Food", "Groceries", "Transport", "Utilities",
                    "Entertainment", "Shopping", "Health", "Other"),
            CategoryType.BILL, List.of(
                    "Utilities", "Subscription", "Internet", "Phone",
                    "Rent", "Insurance", "Streaming", "Other"),
            CategoryType.DEBT, List.of(
                    "Credit Card", "Personal Loan", "Mortgage",
                    "Auto Loan", "Student Loan", "Family", "Other"),
            CategoryType.SAVING, List.of(
                    "Emergency Fund", "Investment", "Short-term",
                    "Long-term", "Retirement", "Travel", "Other")
    );

    public void seedIfEmpty(Long userId) {
        if (userId == null) return;
        if (repo.countByUserId(userId) > 0) {
            log.info("[CategorySeeder] User {} already has categories — skipping seed.", userId);
            return;
        }
        int created = seedAll(userId);
        log.info("[CategorySeeder] Seeded {} default categories for user {}.", created, userId);
    }

    /**
     * Adds any default categories that don't already exist for this user, per (type, name).
     * Skips duplicates (case-insensitive). Returns the number of new categories created.
     *
     * Use this when the user explicitly asks to "load defaults" from the Settings UI —
     * it's non-destructive and respects anything they've already added.
     */
    public int addMissingDefaults(Long userId) {
        if (userId == null) return 0;
        int created = 0;
        for (Map.Entry<CategoryType, List<String>> e : DEFAULTS.entrySet()) {
            for (String name : e.getValue()) {
                if (!repo.existsByUserIdAndTypeAndNameIgnoreCase(userId, e.getKey(), name)) {
                    repo.save(Category.builder()
                            .userId(userId)
                            .type(e.getKey())
                            .name(name)
                            .build());
                    created++;
                }
            }
        }
        log.info("[CategorySeeder] Added {} missing default categories for user {}.", created, userId);
        return created;
    }

    private int seedAll(Long userId) {
        int created = 0;
        for (Map.Entry<CategoryType, List<String>> e : DEFAULTS.entrySet()) {
            for (String name : e.getValue()) {
                repo.save(Category.builder()
                        .userId(userId)
                        .type(e.getKey())
                        .name(name)
                        .build());
                created++;
            }
        }
        return created;
    }
}
