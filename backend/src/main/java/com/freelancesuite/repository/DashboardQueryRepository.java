package com.freelancesuite.repository;

import com.freelancesuite.entity.Project;
import com.freelancesuite.entity.Task;
import com.freelancesuite.entity.enums.InvoiceStatus;
import com.freelancesuite.entity.enums.TaskStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Aggregate queries behind the dashboard summary, so the browser never downloads whole tables to count them.
 *
 * <p>Every query takes the same viewer scope: {@code scope} is AGENCY, MEMBER or CLIENT; {@code email} (lower
 * case) narrows CLIENT to its own projects; {@code memberId} narrows MEMBER to projects and tasks assigned to
 * them. Parameters are never null, which keeps the SQL typed on PostgreSQL.</p>
 */
public interface DashboardQueryRepository extends Repository<Project, Long> {

    String PROJECT_SCOPE = "p.client.agency.id = :agencyId AND ("
            + ":scope = 'AGENCY'"
            + " OR (:scope = 'CLIENT' AND LOWER(p.client.email) = :email)"
            + " OR (:scope = 'MEMBER' AND EXISTS (SELECT 1 FROM Task a WHERE a.project = p AND a.assignedTo.id = :memberId)))";

    String TASK_SCOPE = "t.project.client.agency.id = :agencyId AND ("
            + ":scope = 'AGENCY'"
            + " OR (:scope = 'CLIENT' AND LOWER(t.project.client.email) = :email AND t.isClientVisible = true)"
            + " OR (:scope = 'MEMBER' AND t.assignedTo.id = :memberId))";

    String INVOICE_SCOPE = "i.project.client.agency.id = :agencyId AND ("
            + ":scope = 'AGENCY'"
            + " OR (:scope = 'CLIENT' AND LOWER(i.project.client.email) = :email AND i.status <> com.freelancesuite.entity.enums.InvoiceStatus.DRAFT))";

    @Query("SELECT COUNT(p), COALESCE(SUM(p.budget), 0) FROM Project p WHERE " + PROJECT_SCOPE)
    List<Object[]> projectCountAndBudget(@Param("agencyId") Long agencyId, @Param("scope") String scope,
                                         @Param("email") String email, @Param("memberId") Long memberId);

    @Query("SELECT p.id FROM Project p WHERE " + PROJECT_SCOPE + " ORDER BY p.id DESC")
    List<Long> projectIds(@Param("agencyId") Long agencyId, @Param("scope") String scope,
                          @Param("email") String email, @Param("memberId") Long memberId, Pageable pageable);

    @Query("SELECT t.status, COUNT(t) FROM Task t WHERE " + TASK_SCOPE + " GROUP BY t.status")
    List<Object[]> taskCountsByStatus(@Param("agencyId") Long agencyId, @Param("scope") String scope,
                                      @Param("email") String email, @Param("memberId") Long memberId);

    @Query("SELECT t.project.id, t.status, COUNT(t) FROM Task t WHERE " + TASK_SCOPE
            + " AND t.project.id IN :projectIds GROUP BY t.project.id, t.status")
    List<Object[]> taskCountsByProjectAndStatus(@Param("agencyId") Long agencyId, @Param("scope") String scope,
                                                @Param("email") String email, @Param("memberId") Long memberId,
                                                @Param("projectIds") List<Long> projectIds);

    @Query("SELECT t FROM Task t WHERE " + TASK_SCOPE + " AND t.status = :status ORDER BY t.id DESC")
    List<Task> tasksWithStatus(@Param("agencyId") Long agencyId, @Param("scope") String scope,
                               @Param("email") String email, @Param("memberId") Long memberId,
                               @Param("status") TaskStatus status, Pageable pageable);

    @Query("SELECT i.status, COUNT(i), COALESCE(SUM(i.totalAmount), 0) FROM Invoice i WHERE " + INVOICE_SCOPE
            + " GROUP BY i.status")
    List<Object[]> invoiceTotalsByStatus(@Param("agencyId") Long agencyId, @Param("scope") String scope,
                                         @Param("email") String email);

    /** Paid invoices since a date; bucketed by month in Java so the SQL stays portable between H2 and PostgreSQL. */
    @Query("SELECT i.createdAt, i.totalAmount FROM Invoice i WHERE " + INVOICE_SCOPE
            + " AND i.status = :paid AND i.createdAt >= :since")
    List<Object[]> paidInvoicesSince(@Param("agencyId") Long agencyId, @Param("scope") String scope,
                                     @Param("email") String email, @Param("paid") InvoiceStatus paid,
                                     @Param("since") LocalDateTime since);

    @Query("SELECT c.dealStage, COUNT(c) FROM Client c WHERE c.agency.id = :agencyId GROUP BY c.dealStage")
    List<Object[]> clientCountsByStage(@Param("agencyId") Long agencyId);

    /** Completed minutes per hourly rate across the viewer's projects; money is computed with LaborCost in Java. */
    @Query("SELECT te.user.hourlyRate, SUM(te.durationMinutes) FROM TimeEntry te JOIN te.task tk JOIN tk.project p WHERE "
            + PROJECT_SCOPE + " AND te.endTime IS NOT NULL AND te.durationMinutes > 0 GROUP BY te.user.hourlyRate")
    List<Object[]> loggedMinutesByRate(@Param("agencyId") Long agencyId, @Param("scope") String scope,
                                       @Param("email") String email, @Param("memberId") Long memberId);
}
