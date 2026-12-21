package com.spentra.backend.model.dto.expense;

import java.math.BigDecimal;

import java.time.LocalDate;
import java.util.UUID;

import com.spentra.backend.model.dto.category.CategoryResponse;
import com.spentra.backend.model.enums.RecurrencePeriod;
import com.spentra.backend.model.enums.TransactionType;

import lombok.AllArgsConstructor;
import lombok.Getter;

/**
 * Data Transfer Object (DTO) representing a transaction response.
 * Includes complete state representing the recurrence and scheduling attributes of the transaction.
 */
@Getter
@AllArgsConstructor
public class ExpenseResponse {
    private UUID id;
    private String title;
    private BigDecimal amount;
    private CategoryResponse category;
    private TransactionType type;
    private LocalDate transactionDate;
    private Boolean isRecurring;
    private RecurrencePeriod recurrence;
    private LocalDate nextExecutionDate;
}
