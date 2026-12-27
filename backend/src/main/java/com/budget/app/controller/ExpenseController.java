package com.budget.app.controller;

import com.budget.app.entity.Expense;
import com.budget.app.entity.SavingTransaction;
import com.budget.app.entity.TransactionType;
import com.budget.app.repository.DebtRepository;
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
import java.time.YearMonth;
import java.util.List;
import java.util.Objects;

@RestController
@RequestMapping("/api/expenses")
@RequiredArgsConstructor
public class ExpenseController {
    private final ExpenseRepository repo;
    private final SavingTransactionRepository txnRepo;
    private final SavingRepository savingRepo;
    private final DebtRepository debtRepo;
    private final CurrentUserService currentUser;

    @GetMapping
    public List<Expense> all(
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month) {
        Long uid = currentUser.getUserId();
        if (year != null && month != null) {
            YearMonth ym = YearMonth.of(year, month);
            return repo.findByUserIdAndExpenseDateBetweenOrderByExpenseDateDesc(
                    uid, ym.atDay(1), ym.atEndOfMonth());
        }
        return repo.findAllByUserIdOrderByExpenseDateDesc(uid);
    }

    @Transactional
    @PostMapping
    public Expense create(@Valid @RequestBody Expense e) {
        Long uid = currentUser.getUserId();
        e.setId(null);
        e.setUserId(uid);
        e.setLinkedTransactionId(null);
        if (e.getExpenseDate() == null) e.setExpenseDate(LocalDate.now());

        // Validate the savings link belongs to this user (ignore it if not)
        Long savingId = e.getSavingId();
        if (savingId != null && !savingRepo.existsByIdAndUserId(savingId, uid)) {
            e.setSavingId(null);
            savingId = null;
        }

        // Validate the debt link belongs to this user (ignore it if not)
        if (e.getDebtId() != null && !debtRepo.existsByIdAndUserId(e.getDebtId(), uid)) {
            e.setDebtId(null);
        }

        // Monthly bill and debt are mutually exclusive — they cover the same "fixed obligation"
        // slot in the Monthly Net calculation. If both are set, prefer debt (it was explicit).
        if (e.getMonthlyBillId() != null && e.getDebtId() != null) {
            e.setMonthlyBillId(null);
        }

        Expense saved = repo.save(e);

        if (savingId != null) {
            SavingTransaction txn = createLinkedWithdrawal(saved, uid);
            saved.setLinkedTransactionId(txn.getId());
            saved = repo.save(saved);
        }
        return saved;
    }

    @Transactional
    @PutMapping("/{id}")
    public ResponseEntity<Expense> update(@PathVariable Long id, @Valid @RequestBody Expense e) {
        Long uid = currentUser.getUserId();
        return repo.findByIdAndUserId(id, uid).map(existing -> {
            // Validate incoming savingId
            Long newSavingId = e.getSavingId();
            if (newSavingId != null && !savingRepo.existsByIdAndUserId(newSavingId, uid)) {
                newSavingId = null;
            }

            // Validate incoming debtId
            Long newDebtId = e.getDebtId();
            if (newDebtId != null && !debtRepo.existsByIdAndUserId(newDebtId, uid)) {
                newDebtId = null;
            }

            // Mutually exclusive: debt wins over bill if both are set
            Long newBillId = e.getMonthlyBillId();
            if (newBillId != null && newDebtId != null) {
                newBillId = null;
            }

            Long oldSavingId = existing.getSavingId();
            Long oldTxnId = existing.getLinkedTransactionId();

            // Apply expense field updates first
            existing.setName(e.getName());
            existing.setAmount(e.getAmount());
            existing.setCategory(e.getCategory());
            existing.setExpenseDate(e.getExpenseDate());
            existing.setMonthlyBillId(newBillId);
            existing.setDebtId(newDebtId);
            existing.setSavingId(newSavingId);

            // Sync the linked SavingTransaction
            if (newSavingId == null) {
                // Unlinked (either was already unlinked, or user removed the link)
                if (oldTxnId != null) {
                    txnRepo.findByIdAndUserId(oldTxnId, uid).ifPresent(txnRepo::delete);
                }
                existing.setLinkedTransactionId(null);
            } else if (!Objects.equals(oldSavingId, newSavingId)) {
                // Linked to a different (or new) savings account — drop old, create fresh
                if (oldTxnId != null) {
                    txnRepo.findByIdAndUserId(oldTxnId, uid).ifPresent(txnRepo::delete);
                }
                SavingTransaction txn = createLinkedWithdrawal(existing, uid);
                existing.setLinkedTransactionId(txn.getId());
            } else {
                // Same savings account — sync fields of the existing withdrawal
                if (oldTxnId != null) {
                    SavingTransaction found = txnRepo.findByIdAndUserId(oldTxnId, uid).orElse(null);
                    if (found != null) {
                        found.setAmount(existing.getAmount());
                        found.setTransactionDate(existing.getExpenseDate());
                        found.setNote(expenseNote(existing.getName()));
                        txnRepo.save(found);
                    } else {
                        // Link was broken — recreate
                        SavingTransaction txn = createLinkedWithdrawal(existing, uid);
                        existing.setLinkedTransactionId(txn.getId());
                    }
                } else {
                    SavingTransaction txn = createLinkedWithdrawal(existing, uid);
                    existing.setLinkedTransactionId(txn.getId());
                }
            }

            return ResponseEntity.ok(repo.save(existing));
        }).orElse(ResponseEntity.notFound().build());
    }

    @Transactional
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Long uid = currentUser.getUserId();
        return repo.findByIdAndUserId(id, uid).map(e -> {
            // Cascade-delete the linked withdrawal
            if (e.getLinkedTransactionId() != null) {
                txnRepo.findByIdAndUserId(e.getLinkedTransactionId(), uid).ifPresent(txnRepo::delete);
            }
            repo.delete(e);
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }

    // ---------- helpers ----------

    private SavingTransaction createLinkedWithdrawal(Expense e, Long uid) {
        SavingTransaction txn = SavingTransaction.builder()
                .userId(uid)
                .savingId(e.getSavingId())
                .type(TransactionType.WITHDRAWAL)
                .amount(e.getAmount() == null ? BigDecimal.ZERO : e.getAmount())
                .transactionDate(e.getExpenseDate())
                .note(expenseNote(e.getName()))
                .sourceExpenseId(e.getId())
                .build();
        return txnRepo.save(txn);
    }

    private String expenseNote(String expenseName) {
        return "Expense: " + (expenseName == null ? "" : expenseName);
    }
}
