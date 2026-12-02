package com.freelancesuite.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

/** Rupees per hour used to cost and invoice a team member's logged time. */
public record HourlyRateRequest(
        @NotNull @DecimalMin("0.00") @DecimalMax("100000.00") @Digits(integer = 8, fraction = 2)
        BigDecimal hourlyRate) {
}
