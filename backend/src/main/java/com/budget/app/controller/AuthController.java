package com.budget.app.controller;

import com.budget.app.entity.User;
import com.budget.app.repository.UserRepository;
import com.budget.app.service.CategorySeeder;
import com.budget.app.service.JwtService;
import jakarta.validation.constraints.NotBlank;
import lombok.*;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final CategorySeeder categorySeeder;

    public AuthController(UserRepository users, PasswordEncoder encoder, JwtService jwt, CategorySeeder categorySeeder) {
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
        this.categorySeeder = categorySeeder;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody AuthRequest req) {
        String u = safe(req.getUsername());
        String p = req.getPassword() == null ? "" : req.getPassword();
        if (u.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Username is required"));
        }
        if (p.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Password is required"));
        }
        if (users.existsByUsername(u)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Username already taken"));
        }
        User user = User.builder()
                .username(u)
                .passwordHash(encoder.encode(p))
                .build();
        user = users.save(user);
        // Seed default categories so the new user has sensible dropdowns from day 1
        categorySeeder.seedIfEmpty(user.getId());
        return ResponseEntity.ok(tokenResponse(user));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody AuthRequest req) {
        String u = safe(req.getUsername());
        String p = req.getPassword() == null ? "" : req.getPassword();
        var opt = users.findByUsername(u);
        if (opt.isEmpty() || !encoder.matches(p, opt.get().getPasswordHash())) {
            return ResponseEntity.status(401).body(Map.of("error", "Invalid username or password"));
        }
        return ResponseEntity.ok(tokenResponse(opt.get()));
    }

    /** Returns the current user if authenticated, otherwise 401. Handy for
     *  the SPA to verify a stored token on startup. */
    @GetMapping("/me")
    public ResponseEntity<?> me(Authentication auth) {
        if (auth == null || auth.getName() == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Not authenticated"));
        }
        return users.findByUsername(auth.getName())
                .<ResponseEntity<?>>map(u -> ResponseEntity.ok(Map.of(
                        "id", u.getId(),
                        "username", u.getUsername(),
                        "createdAt", u.getCreatedAt())))
                .orElseGet(() -> ResponseEntity.status(401).body(Map.of("error", "User not found")));
    }

    private Map<String, Object> tokenResponse(User user) {
        return Map.of(
                "token", jwt.generate(user.getUsername()),
                "user", Map.of(
                        "id", user.getId(),
                        "username", user.getUsername()
                ),
                "ttlSeconds", jwt.getTtlSeconds()
        );
    }

    private String safe(String s) { return s == null ? "" : s.trim(); }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class AuthRequest {
        @NotBlank private String username;
        @NotBlank private String password;
    }
}
