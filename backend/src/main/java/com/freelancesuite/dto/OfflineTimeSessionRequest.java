package com.freelancesuite.dto;

import jakarta.validation.constraints.NotNull;

import java.time.Instant;

/** A timer started and stopped while the browser was offline, replayed with its real start and end times. */
public record OfflineTimeSessionRequest(@NotNull Long taskId, @NotNull Instant startedAt, @NotNull Instant endedAt) {
}
