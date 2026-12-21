package com.spentra.backend.model.dto.ai;

import java.math.BigDecimal;

import java.time.LocalDate;
import java.util.UUID;

import com.spentra.backend.model.enums.TransactionType;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class TransactionDraftResponse {
    private String title;
    private BigDecimal amount;
    private TransactionType type;
    private UUID categoryId;
    private String categoryName;
    private LocalDate transactionDate;
    private String confidence;
}
