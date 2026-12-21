package com.spentra.backend.util;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Helpers for handling monetary amounts as exact decimals with two fractional digits.
 */
public final class Money {

    private static final int SCALE = 2;

    private Money() {
    }

    /**
     * Rounds an amount to two decimal places using half-up rounding.
     *
     * @param amount the amount to normalize, may be null
     * @return the rounded amount, or null if the input was null
     */
    public static BigDecimal normalize(BigDecimal amount) {
        return amount == null ? null : amount.setScale(SCALE, RoundingMode.HALF_UP);
    }

    /**
     * Parses a plain decimal string into a normalized amount.
     *
     * @param value a decimal string such as "12.5"
     * @return the amount rounded to two decimal places
     */
    public static BigDecimal parse(String value) {
        return normalize(new BigDecimal(value));
    }
}
