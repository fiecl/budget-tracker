package com.budget.app.controller;

import com.budget.app.entity.Saving;
import com.budget.app.entity.SavingTransaction;
import com.budget.app.entity.TransactionType;
import com.budget.app.repository.SavingRepository;
import com.budget.app.repository.SavingTransactionRepository;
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

    private void injectBalance(Saving s) {
        BigDecimal bal = txnRepo.computeBalance(s.getId());
        s.setAmount(bal == null ? BigDecimal.ZERO : bal);
    }

    @GetMapping
    public List<Saving> all() {
        List<Saving> savings = repo.findAll();
        for (Saving s : savings) injectBalance(s);
        return savings;
    }

    /** Create a new savings account. If `amount` > 0, auto-creates an "Initial deposit" transaction. */
    @Transactional
    @PostMapping
    public Saving create(@Valid @RequestBody Saving s) {
        BigDecimal initial = s.getAmount();
        s.setAmount(BigDecimal.ZERO); // balance comes from transactions
        Saving saved = repo.save(s);

        if (initial != null && initial.compareTo(BigDecimal.ZERO) > 0) {
            txnRepo.save(SavingTransaction.builder()
                    .savingId(saved.getId())
                    .type(TransactionType.DEPOSIT)
                    .amount(initial)
                    .transactionDate(LocalDate.now())
                    .note("Initial deposit")
                    .build());
        }
        injectBalance(saved);
        return saved;
    }

    /** Update bank name or category only — balance is managed through transactions. */
    @PutMapping("/{id}")
    public ResponseEntity<Saving> update(@PathVariable Long id, @Valid @RequestBody Saving s) {
        return repo.findById(id).map(existing -> {
            existing.setBankName(s.getBankName());
            existing.setCategory(s.getCategory());
            Saving saved = repo.save(existing);
            injectBalance(saved);
            return ResponseEntity.ok(saved);
        }).orElse(ResponseEntity.notFound().build());
    }

    @Transactional
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!repo.existsById(id)) return ResponseEntity.notFound().build();
        txnRepo.deleteBySavingId(id);
        repo.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
