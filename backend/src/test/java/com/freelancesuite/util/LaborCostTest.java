package com.freelancesuite.util;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LaborCostTest {

    @Test
    void costIsExactToThePaise() {
        // 0.1 h x 1,000.10 = 100.01 exactly; double math gives 100.01000000000002.
        assertEquals(new BigDecimal("100.01"), LaborCost.of(6, new BigDecimal("1000.10")));
        assertEquals(new BigDecimal("181.68"), LaborCost.of(91, new BigDecimal("119.79")));
        assertEquals(new BigDecimal("1.50"), LaborCost.hours(90));
    }

    @Test
    void missingOrZeroRatesCostNothingAndAreNotBillable() {
        assertEquals(new BigDecimal("0.00"), LaborCost.of(60, null));
        assertEquals(new BigDecimal("0.00"), LaborCost.of(60, BigDecimal.ZERO));
        assertEquals(new BigDecimal("0.00"), LaborCost.of(null, new BigDecimal("500")));
        assertEquals(new BigDecimal("0.00"), LaborCost.of(-30, new BigDecimal("500")));
        assertFalse(LaborCost.hasRate(null));
        assertFalse(LaborCost.hasRate(BigDecimal.ZERO));
        assertTrue(LaborCost.hasRate(new BigDecimal("0.01")));
    }
}
