package com.budget.app.controller;

import com.budget.app.entity.Saving;
import com.budget.app.entity.SavingTransaction;
import com.budget.app.entity.TransactionType;
import com.budget.app.repository.SavingRepository;
import com.budget.app.repository.SavingTransactionRepository;
import com.budget.app.service.CurrentUserService;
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
    private final CurrentUserService currentUser;

    @GetMapping("/{savingId}/transactions")
    public ResponseEntity<List<SavingTransaction>> list(@PathVariable Long savingId) {
        Long uid = currentUser.getUserId();
        if (!savingRepo.existsByIdAndUserId(savingId, uid)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(txnRepo.findBySavingIdAndUserIdOrderByTransactionDateDescIdDesc(savingId, uid));
    }

    /** ALL transactions for the current user, newest first.
     *  Powers the Transaction History page. */
    @GetMapping("/transactions")
    public List<SavingTransaction> allTransactions() {
        return txnRepo.findAllByUserIdOrderByTransactionDateDescIdDesc(currentUser.getUserId());
    }

    @PostMapping("/{savingId}/transactions")
    public ResponseEntity<SavingTransaction> create(
            @PathVariable Long savingId,
            @Valid @RequestBody SavingTransaction t) {
        Long uid = currentUser.getUserId();
        if (!savingRepo.existsByIdAndUserId(savingId, uid)) return ResponseEntity.notFound().build();
        t.setId(null);
        t.setUserId(uid);
        t.setSavingId(savingId);
        if (t.getTransactionDate() == null) t.setTransactionDate(LocalDate.now());
        t.setTransferGroupId(null);
        return ResponseEntity.ok(txnRepo.save(t));
    }

    @Transactional
    @DeleteMapping("/transactions/{id}")
    public ResponseEntity<Void> deleteTxn(@PathVariable Long id) {
        Long uid = currentUser.getUserId();
        return txnRepo.findByIdAndUserId(id, uid).map(t -> {
            if (t.getTransferGroupId() != null) {
                List<SavingTransaction> pair = txnRepo.findByTransferGroupIdAndUserId(t.getTransferGroupId(), uid);
                txnRepo.deleteAll(pair);
            } else {
                txnRepo.delete(t);
            }
            return ResponseEntity.noContent().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }

    @Transactional
    @PostMapping("/transfer")
    public ResponseEntity<List<SavingTransaction>> transfer(@Valid @RequestBody TransferRequest req) {
        Long uid = currentUser.getUserId();
        if (req.fromSavingId == null || req.toSavingId == null) return ResponseEntity.badRequest().build();
        if (req.fromSavingId.equals(req.toSavingId)) return ResponseEntity.badRequest().build();
        if (req.amount == null || req.amount.compareTo(BigDecimal.ZERO) <= 0) return ResponseEntity.badRequest().build();

        Saving from = savingRepo.findByIdAndUserId(req.fromSavingId, uid).orElse(null);
        Saving to = savingRepo.findByIdAndUserId(req.toSavingId, uid).orElse(null);
        if (from == null || to == null) return ResponseEntity.notFound().build();

        LocalDate date = req.transactionDate != null ? req.transactionDate : LocalDate.now();
        String groupId = UUID.randomUUID().toString();
        String userNote = (req.note != null && !req.note.isBlank()) ? req.note : null;

        String withdrawNote = userNote != null ? userNote
                : "Transfer to " + to.getBankName() + " · " + to.getCategory();
        String depositNote = userNote != null ? userNote
                : "Transfer from " + from.getBankName() + " · " + from.getCategory();

        SavingTransaction withdrawal = SavingTransaction.builder()
                .userId(uid)
                .savingId(from.getId())
                .type(TransactionType.WITHDRAWAL)
                .amount(req.amount)
                .transactionDate(date)
                .note(withdrawNote)
                .transferGroupId(groupId)
                .build();

        SavingTransaction deposit = SavingTransaction.builder()
                .userId(uid)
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
