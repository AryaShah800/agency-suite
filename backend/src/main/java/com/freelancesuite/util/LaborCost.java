package com.freelancesuite.util;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * The one rule for turning logged minutes into money. Profitability, logged value and
 * invoices from unbilled time all use it, so they can never disagree about a rate.
 * A member without an hourly rate costs 0; invoicing their time is refused instead of
 * billing the client at a made-up default.
 */
public final class LaborCost {

    private static final BigDecimal MINUTES_PER_HOUR = BigDecimal.valueOf(60);

    private LaborCost() {
    }

    public static boolean hasRate(BigDecimal hourlyRate) {
        return hourlyRate != null && hourlyRate.signum() > 0;
    }

    /** Hours rounded to two decimals, for invoice line descriptions. */
    public static BigDecimal hours(Integer minutes) {
        int safeMinutes = minutes == null ? 0 : Math.max(0, minutes);
        return BigDecimal.valueOf(safeMinutes).divide(MINUTES_PER_HOUR, 2, RoundingMode.HALF_UP);
    }

    /** minutes / 60 x rate, rounded half-up to paise. Null or negative inputs count as 0. */
    public static BigDecimal of(Integer minutes, BigDecimal hourlyRate) {
        if (!hasRate(hourlyRate) || minutes == null || minutes <= 0) {
            return BigDecimal.ZERO.setScale(2);
        }
        return hourlyRate.multiply(BigDecimal.valueOf(minutes))
                .divide(MINUTES_PER_HOUR, 2, RoundingMode.HALF_UP);
    }
}
