package com.freelancesuite.util;

import org.junit.jupiter.api.Test;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class FixedWindowRateLimiterTest {

    private static final long MINUTE = 60_000L;

    @Test
    void blocksAfterTheLimitWithinOneWindow() {
        FixedWindowRateLimiter limiter = new FixedWindowRateLimiter(3, Duration.ofMinutes(1), 100);
        for (int i = 0; i < 3; i++) assertTrue(limiter.tryAcquire("ip-a", i * 1_000L));
        assertFalse(limiter.tryAcquire("ip-a", 4_000L));
        assertTrue(limiter.tryAcquire("ip-b", 4_000L), "keys are counted separately");
    }

    @Test
    void steadyTrafficGetsAFreshWindowInsteadOfAPermanentLockout() {
        // One call every 50 s never leaves a full minute idle. A cache that expires
        // after the last write would count these forever and block call 4 onward.
        FixedWindowRateLimiter limiter = new FixedWindowRateLimiter(3, Duration.ofMinutes(1), 100);
        for (int i = 0; i < 20; i++) {
            assertTrue(limiter.tryAcquire("ip-a", i * 50_000L), "call " + i + " should be allowed");
        }
    }

    @Test
    void aBlockedClientIsAllowedAgainOnceItsWindowEnds() {
        FixedWindowRateLimiter limiter = new FixedWindowRateLimiter(2, Duration.ofMinutes(1), 100);
        assertTrue(limiter.tryAcquire("ip-a", 0));
        assertTrue(limiter.tryAcquire("ip-a", 10_000L));
        assertFalse(limiter.tryAcquire("ip-a", 20_000L));
        assertFalse(limiter.tryAcquire("ip-a", 59_999L));
        assertTrue(limiter.tryAcquire("ip-a", MINUTE));
    }
}
