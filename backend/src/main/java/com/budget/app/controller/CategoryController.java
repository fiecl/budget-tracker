package com.budget.app.controller;

import com.budget.app.entity.Category;
import com.budget.app.entity.CategoryType;
import com.budget.app.repository.CategoryRepository;
import com.budget.app.service.CategorySeeder;
import com.budget.app.service.CurrentUserService;
import jakarta.validation.Valid;
import lombok.*;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/categories")
@RequiredArgsConstructor
public class CategoryController {

    private final CategoryRepository repo;
    private final CurrentUserService currentUser;
    private final CategorySeeder seeder;

    /** List categories for the current user. Optionally filter by type. */
    @GetMapping
    public List<Category> all(@RequestParam(required = false) CategoryType type) {
        Long uid = currentUser.getUserId();
        if (type != null) {
            return repo.findAllByUserIdAndTypeOrderByNameAsc(uid, type);
        }
        return repo.findAllByUserIdOrderByTypeAscNameAsc(uid);
    }

    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody CategoryRequest req) {
        Long uid = currentUser.getUserId();
        if (req.type == null) return ResponseEntity.badRequest().body(Map.of("error", "type is required"));
        String name = safe(req.name);
        if (name.isBlank()) return ResponseEntity.badRequest().body(Map.of("error", "name is required"));
        if (repo.existsByUserIdAndTypeAndNameIgnoreCase(uid, req.type, name)) {
            return ResponseEntity.badRequest().body(Map.of("error", "A category with that name already exists for this type."));
        }
        Category saved = repo.save(Category.builder()
                .userId(uid)
                .type(req.type)
                .name(name)
                .build());
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Long id, @Valid @RequestBody CategoryRequest req) {
        Long uid = currentUser.getUserId();
        String name = safe(req.name);
        if (name.isBlank()) return ResponseEntity.badRequest().body(Map.of("error", "name is required"));
        return repo.findByIdAndUserId(id, uid).<ResponseEntity<?>>map(existing -> {
            // Only allow rename for now (type is fixed)
            if (!existing.getName().equalsIgnoreCase(name)
                    && repo.existsByUserIdAndTypeAndNameIgnoreCase(uid, existing.getType(), name)) {
                return ResponseEntity.badRequest().body(Map.of("error", "A category with that name already exists for this type."));
            }
            existing.setName(name);
            return ResponseEntity.ok(repo.save(existing));
        }).orElseGet(() -> ResponseEntity.notFound().build());
    }

    /** Load any default categories that the current user doesn't already have.
     *  Non-destructive — skips names that already exist for a given type. */
    @PostMapping("/seed-defaults")
    public Map<String, Object> seedDefaults() {
        int added = seeder.addMissingDefaults(currentUser.getUserId());
        return Map.of("added", added);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Long uid = currentUser.getUserId();
        return repo.findByIdAndUserId(id, uid).map(c -> {
            repo.delete(c);
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }

    private String safe(String s) { return s == null ? "" : s.trim(); }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class CategoryRequest {
        private CategoryType type;
        private String name;
    }
}
