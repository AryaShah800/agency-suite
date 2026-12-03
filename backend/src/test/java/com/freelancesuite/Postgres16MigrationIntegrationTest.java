package com.freelancesuite;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Runs in CI against an isolated PostgreSQL 16 service. Starting the production
 * Spring profile applies Flyway and Hibernate validates every mapped entity.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@ActiveProfiles({"prod", "migration-test"})
@EnabledIfEnvironmentVariable(named = "POSTGRES_MIGRATION_TEST", matches = "true")
class Postgres16MigrationIntegrationTest {

    @Autowired
    private Flyway flyway;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void migrationRunsAndProductionEntitiesValidateAgainstPostgres16() {
        String serverVersion = jdbcTemplate.queryForObject("SHOW server_version", String.class);
        assertTrue(serverVersion != null && serverVersion.startsWith("16."),
                () -> "This CI migration test must run against PostgreSQL 16; connected to " + serverVersion);
        flyway.validate();
        assertTrue(flyway.info().current() != null
                        && "6".equals(flyway.info().current().getVersion().getVersion()),
                "Flyway V6 must be applied to the clean PostgreSQL 16 database.");
        assertTableExists("agencies");
        assertTableExists("app_users");
        assertTableExists("proposals");
        assertTableExists("invoices");
        assertTableAbsent("contracts");
        assertTableAbsent("signature_events");
        assertColumnExists("proposals", "client_email");
        assertColumnExists("proposals", "client_id");
        assertColumnExists("invoice_line_items", "sac_code");
        String rateType = jdbcTemplate.queryForObject(
                "SELECT data_type || '(' || numeric_precision || ',' || numeric_scale || ')' "
                        + "FROM information_schema.columns WHERE table_schema = current_schema() "
                        + "AND table_name = 'app_users' AND column_name = 'hourly_rate'", String.class);
        assertTrue("numeric(10,2)".equals(rateType), () -> "hourly_rate must be exact money, was " + rateType);
        Integer recurringColumns = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = current_schema() "
                        + "AND table_name = 'invoices' AND column_name = 'is_recurring'", Integer.class);
        assertTrue(recurringColumns != null && recurringColumns == 0, "V5 should drop invoices.is_recurring");
        String invitationRoleConstraint = jdbcTemplate.queryForObject(
                "SELECT pg_get_constraintdef(oid) FROM pg_constraint "
                        + "WHERE conrelid = 'agency_invitations'::regclass "
                        + "AND conname = 'agency_invitations_role_check'",
                String.class);
        assertTrue(invitationRoleConstraint != null && invitationRoleConstraint.contains("'CLIENT'"),
                "Client invitations must be allowed by the role constraint.");
    }

    private void assertTableAbsent(String tableName) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.tables "
                        + "WHERE table_schema = current_schema() AND table_name = ?",
                Integer.class,
                tableName);
        assertTrue(count != null && count == 0, "Migrations should have dropped table " + tableName);
    }

    private void assertTableExists(String tableName) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.tables "
                        + "WHERE table_schema = current_schema() AND table_name = ?",
                Integer.class,
                tableName);
        assertTrue(count != null && count == 1, "Expected migrated table " + tableName);
    }

    private void assertColumnExists(String tableName, String columnName) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.columns "
                        + "WHERE table_schema = current_schema() AND table_name = ? AND column_name = ?",
                Integer.class, tableName, columnName);
        assertTrue(count != null && count == 1,
                () -> "Expected migrated column " + tableName + "." + columnName);
    }
}
