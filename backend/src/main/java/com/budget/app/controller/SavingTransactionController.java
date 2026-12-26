package com.budget.app.controller;

import com.budget.app.entity.Saving;
import com.budget.app.entity.SavingTransaction;
import com.budget.app.entity.TransactionType;
import com.budget.app.repository.SavingRepository;
import com.budget.app.repository.SavingTransactionRepository;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/savings")
@RequiredArgsConstructor
public class SavingTransactionController {
    private final SavingTransactionRepository txnRepo;
    private final SavingRepository savingRepo;

    /** List all transactions for one savings account. */
    @GetMapping("/{savingId}/transactions")
    public ResponseEntity<List<SavingTransaction>> list(@PathVariable Long savingId) {
        if (!savingRepo.existsById(savingId)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(txnRepo.findBySavingIdOrderByTransactionDateDescIdDesc(savingId));
    }

    /** Create a deposit or withdrawal. */
    @PostMapping("/{savingId}/transactions")
    public ResponseEntity<SavingTransaction> create(
            @PathVariable Long savingId,
            @Valid @RequestBody SavingTransaction t) {
        if (!savingRepo.existsById(savingId)) return ResponseEntity.notFound().build();
        t.setSavingId(savingId);
        if (t.getTransactionDate() == null) t.setTransactionDate(LocalDate.now());
        t.setTransferGroupId(null); // standalone txns can't claim a transfer id
        return ResponseEntity.ok(txnRepo.save(t));
    }

    /** Delete a transaction. If it's part of a transfer, deletes both sides. */
    @Transactional
    @DeleteMapping("/transactions/{id}")
    public ResponseEntity<Void> deleteTxn(@PathVariable Long id) {
        return txnRepo.findById(id).map(t -> {
            if (t.getTransferGroupId() != null) {
                List<SavingTransaction> pair = txnRepo.findByTransferGroupId(t.getTransferGroupId());
                txnRepo.deleteAll(pair);
            } else {
                txnRepo.deleteById(id);
            }
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }

    /** Transfer money between two savings accounts. Creates two linked transactions atomically. */
    @Transactional
    @PostMapping("/transfer")
    public ResponseEntity<List<SavingTransaction>> transfer(@Valid @RequestBody TransferRequest req) {
        if (req.fromSavingId == null || req.toSavingId == null) return ResponseEntity.badRequest().build();
        if (req.fromSavingId.equals(req.toSavingId)) return ResponseEntity.badRequest().build();
        if (req.amount == null || req.amount.compareTo(BigDecimal.ZERO) <= 0) return ResponseEntity.badRequest().build();

        Saving from = savingRepo.findById(req.fromSavingId).orElse(null);
        Saving to = savingRepo.findById(req.toSavingId).orElse(null);
        if (from == null || to == null) return ResponseEntity.notFound().build();

        LocalDate date = req.transactionDate != null ? req.transactionDate : LocalDate.now();
        String groupId = UUID.randomUUID().toString();
        String userNote = (req.note != null && !req.note.isBlank()) ? req.note : null;

        String withdrawNote = userNote != null
                ? userNote
                : "Transfer to " + to.getBankName() + " · " + to.getCategory();
        String depositNote = userNote != null
                ? userNote
                : "Transfer from " + from.getBankName() + " · " + from.getCategory();

        SavingTransaction withdrawal = SavingTransaction.builder()
                .savingId(from.getId())
                .type(TransactionType.WITHDRAWAL)
                .amount(req.amount)
                .transactionDate(date)
                .note(withdrawNote)
                .transferGroupId(groupId)
                .build();

        SavingTransaction deposit = SavingTransaction.builder()
                .savingId(to.getId())
                .type(TransactionType.DEPOSIT)
                .amount(req.amount)
                .transactionDate(date)
                .note(depositNote)
                .transferGroupId(groupId)
                .build();

        List<SavingTransaction> saved = txnRepo.saveAll(List.of(withdrawal, deposit));
        return ResponseEntity.ok(saved);
    }

    @Data
    public static class TransferRequest {
        private Long fromSavingId;
        private Long toSavingId;
        private BigDecimal amount;
        private LocalDate transactionDate;
        private String note;
    }
}
