package com.spentra.backend.util;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class MoneyTest {

    @Test
    void normalize_roundsHalfUpToTwoDecimals() {
        assertEquals(new BigDecimal("10.01"), Money.normalize(new BigDecimal("10.005")));
        assertEquals(new BigDecimal("10.00"), Money.normalize(new BigDecimal("10.004")));
        assertEquals(new BigDecimal("5.00"), Money.normalize(new BigDecimal("5")));
    }

    @Test
    void normalize_keepsNull() {
        assertNull(Money.normalize(null));
    }

    @Test
    void parse_readsDecimalStrings() {
        assertEquals(new BigDecimal("12.50"), Money.parse("12.5"));
    }

    @Test
    void decimalSumsAreExact() {
        BigDecimal sum = Money.parse("0.1").add(Money.parse("0.2"));
        assertEquals(new BigDecimal("0.30"), sum);
    }
}
