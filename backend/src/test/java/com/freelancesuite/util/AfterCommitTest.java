package com.freelancesuite.util;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class AfterCommitTest {

    private final TransactionTemplate tx = new TransactionTemplate(new DataSourceTransactionManager(
            new DriverManagerDataSource("jdbc:h2:mem:after-commit;DB_CLOSE_DELAY=-1", "sa", "")));

    @Test
    void runsOnlyAfterTheTransactionCommits() {
        List<String> sent = new ArrayList<>();
        tx.executeWithoutResult(status -> {
            AfterCommit.run(() -> sent.add("broadcast"));
            assertEquals(List.of(), sent, "nothing may be sent while the transaction is still open");
        });
        assertEquals(List.of("broadcast"), sent);
    }

    @Test
    void neverRunsWhenTheTransactionRollsBack() {
        List<String> sent = new ArrayList<>();
        assertThrows(IllegalStateException.class, () -> tx.executeWithoutResult(status -> {
            AfterCommit.run(() -> sent.add("phantom update"));
            throw new IllegalStateException("save failed");
        }));
        assertEquals(List.of(), sent);
    }

    @Test
    void runsImmediatelyOutsideATransaction() {
        List<String> sent = new ArrayList<>();
        AfterCommit.run(() -> sent.add("now"));
        assertEquals(List.of("now"), sent);
    }
}
