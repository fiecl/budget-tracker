package com.budget.app.controller;

import com.budget.app.entity.Saving;
import com.budget.app.entity.SavingTransaction;
import com.budget.app.entity.TransactionType;
import com.budget.app.repository.ExpenseRepository;
import com.budget.app.repository.SavingRepository;
import com.budget.app.repository.SavingTransactionRepository;
import com.budget.app.service.CurrentUserService;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/savings")
@RequiredArgsConstructor
public class SavingController {
    private final SavingRepository repo;
    private final SavingTransactionRepository txnRepo;
    private final ExpenseRepository expenseRepo;
    private final CurrentUserService currentUser;

    private void injectBalance(Saving s, Long uid) {
        BigDecimal bal = txnRepo.computeBalance(s.getId(), uid);
        s.setAmount(bal == null ? BigDecimal.ZERO : bal);
    }

    @GetMapping
    public List<Saving> all() {
        Long uid = currentUser.getUserId();
        List<Saving> savings = repo.findAllByUserId(uid);
        for (Saving s : savings) injectBalance(s, uid);
        return savings;
    }

    @Transactional
    @PostMapping
    public Saving create(@Valid @RequestBody Saving s) {
        Long uid = currentUser.getUserId();
        BigDecimal initial = s.getAmount();
        s.setUserId(uid);
        s.setId(null);
        s.setAmount(BigDecimal.ZERO);
        Saving saved = repo.save(s);

        if (initial != null && initial.compareTo(BigDecimal.ZERO) > 0) {
            txnRepo.save(SavingTransaction.builder()
                    .userId(uid)
                    .savingId(saved.getId())
                    .type(TransactionType.DEPOSIT)
                    .amount(initial)
                    .transactionDate(LocalDate.now())
                    .note("Initial deposit")
                    .build());
        }
        injectBalance(saved, uid);
        return saved;
    }

    @PutMapping("/{id}")
    public ResponseEntity<Saving> update(@PathVariable Long id, @Valid @RequestBody Saving s) {
        Long uid = currentUser.getUserId();
        return repo.findByIdAndUserId(id, uid).map(existing -> {
            existing.setBankName(s.getBankName());
            existing.setCategory(s.getCategory());
            Saving saved = repo.save(existing);
            injectBalance(saved, uid);
            return ResponseEntity.ok(saved);
        }).orElse(ResponseEntity.notFound().build());
    }

    @Transactional
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Long uid = currentUser.getUserId();
        return repo.findByIdAndUserId(id, uid).map(s -> {
            // Unlink any adhoc expenses that pointed to this account first (so the FK on
            // linked_transaction_id doesn't dangle after the transactions are wiped).
            expenseRepo.unlinkFromSavingForUser(id, uid);
            txnRepo.deleteBySavingIdAndUserId(id, uid);
            repo.delete(s);
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }
}
