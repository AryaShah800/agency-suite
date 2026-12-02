package com.freelancesuite.util;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;

import java.time.Duration;

/**
 * Allows {@code limit} calls per key in each fixed window. The window start is stored
 * with the count, so steady traffic cannot keep one window open forever: a cache that
 * expires entries after the last write would reset its timer on every call and lock
 * out a client that never pauses for a full window.
 */
public final class FixedWindowRateLimiter {

    private final int limit;
    private final long windowMillis;
    private final Cache<String, Window> windows;

    public FixedWindowRateLimiter(int limit, Duration window, long maxKeys) {
        if (limit < 1) throw new IllegalArgumentException("limit must be at least 1");
        this.limit = limit;
        this.windowMillis = window.toMillis();
        // Evicting idle keys only bounds memory; correctness comes from windowStart.
        this.windows = Caffeine.newBuilder().maximumSize(maxKeys).expireAfterAccess(window).build();
    }

    public boolean tryAcquire(String key) {
        return tryAcquire(key, System.currentTimeMillis());
    }

    /** Counts this call and returns false once the key has used its limit in the current window. */
    public boolean tryAcquire(String key, long nowMillis) {
        Window updated = windows.asMap().compute(key == null || key.isBlank() ? "unknown" : key, (k, current) ->
                current == null || nowMillis - current.startMillis() >= windowMillis
                        ? new Window(nowMillis, 1)
                        : new Window(current.startMillis(), current.count() + 1));
        return updated.count() <= limit;
    }

    private record Window(long startMillis, int count) { }
}
