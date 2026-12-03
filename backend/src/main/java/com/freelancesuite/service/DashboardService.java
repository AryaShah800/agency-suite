package com.freelancesuite.service;

import com.freelancesuite.dto.DashboardSummaryDto;
import com.freelancesuite.dto.DashboardSummaryDto.MonthValue;
import com.freelancesuite.dto.DashboardSummaryDto.ProjectProgress;
import com.freelancesuite.dto.DashboardSummaryDto.StatusTotal;
import com.freelancesuite.dto.DashboardSummaryDto.TaskRef;
import com.freelancesuite.entity.Project;
import com.freelancesuite.entity.enums.DealStage;
import com.freelancesuite.entity.enums.InvoiceStatus;
import com.freelancesuite.entity.enums.Role;
import com.freelancesuite.entity.enums.TaskStatus;
import com.freelancesuite.repository.DashboardQueryRepository;
import com.freelancesuite.repository.ProjectRepository;
import com.freelancesuite.security.UserPrincipal;
import com.freelancesuite.util.LaborCost;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Builds the dashboard from a handful of aggregate queries scoped to the viewer, instead of the browser
 * fetching every project, task, invoice and client and counting them itself.
 */
@Service
public class DashboardService {

    static final int MONTHS = 6;
    static final int RECENT_PROJECTS = 5;
    static final int REVIEW_TASKS = 10;

    private final DashboardQueryRepository queries;
    private final ProjectRepository projectRepository;
    private final Clock clock = Clock.systemDefaultZone();

    public DashboardService(DashboardQueryRepository queries, ProjectRepository projectRepository) {
        this.queries = queries;
        this.projectRepository = projectRepository;
    }

    /** The viewer's slice of the agency. ADMIN is a sales role: pipeline only, no delivery or billing data. */
    record Scope(Long agencyId, String name, String email, Long memberId, Role role) {
        static Scope of(UserPrincipal user) {
            String email = user.getEmail() == null ? "" : user.getEmail().toLowerCase(Locale.ROOT);
            return switch (user.getRole()) {
                case CLIENT -> new Scope(user.getAgencyId(), "CLIENT", email, 0L, Role.CLIENT);
                case MEMBER -> new Scope(user.getAgencyId(), "MEMBER", "", user.getId(), Role.MEMBER);
                default -> new Scope(user.getAgencyId(), "AGENCY", "", 0L, user.getRole());
            };
        }

        boolean seesDelivery() { return role != Role.ADMIN; }
        boolean seesMoney() { return role == Role.OWNER || role == Role.CLIENT; }
        boolean seesPipeline() { return role == Role.OWNER || role == Role.ADMIN; }
    }

    @Transactional(readOnly = true)
    public DashboardSummaryDto summaryFor(UserPrincipal user) {
        Scope s = Scope.of(user);

        long projectCount = 0;
        long taskCount = 0;
        long tasksDone = 0;
        BigDecimal totalBudget = null;
        BigDecimal loggedValue = null;
        List<ProjectProgress> recent = List.of();
        List<TaskRef> review = List.of();
        if (s.seesDelivery()) {
            Object[] projectRow = queries.projectCountAndBudget(s.agencyId(), s.name(), s.email(), s.memberId()).get(0);
            projectCount = ((Number) projectRow[0]).longValue();
            Map<TaskStatus, Long> tasksByStatus = toEnumCounts(TaskStatus.class,
                    queries.taskCountsByStatus(s.agencyId(), s.name(), s.email(), s.memberId()));
            taskCount = tasksByStatus.values().stream().mapToLong(Long::longValue).sum();
            tasksDone = tasksByStatus.getOrDefault(TaskStatus.DONE, 0L);
            if (s.seesMoney()) {
                totalBudget = money((BigDecimal) projectRow[1]);
                loggedValue = loggedValue(s);
            }
            recent = recentProjects(s);
            if (s.role() == Role.CLIENT) {
                review = queries.tasksWithStatus(s.agencyId(), s.name(), s.email(), s.memberId(), TaskStatus.REVIEW,
                                PageRequest.of(0, REVIEW_TASKS)).stream()
                        .map(t -> new TaskRef(t.getId(), t.getTitle(), t.getProject().getId(), t.getProject().getTitle()))
                        .toList();
            }
        }

        Long invoiceCount = null;
        BigDecimal paidRevenue = null;
        List<MonthValue> revenueByMonth = null;
        List<StatusTotal> invoicesByStatus = null;
        if (s.seesMoney()) {
            invoicesByStatus = invoiceTotals(s);
            invoiceCount = invoicesByStatus.stream().mapToLong(StatusTotal::count).sum();
            paidRevenue = invoicesByStatus.stream().filter(t -> t.status().equals(InvoiceStatus.PAID.name()))
                    .map(StatusTotal::total).findFirst().orElse(money(BigDecimal.ZERO));
            revenueByMonth = revenueByMonth(s);
        }

        Long clientCount = null;
        Map<String, Long> pipeline = null;
        if (s.seesPipeline()) {
            Map<DealStage, Long> byStage = toEnumCounts(DealStage.class, queries.clientCountsByStage(s.agencyId()));
            pipeline = new LinkedHashMap<>();
            for (DealStage stage : DealStage.values()) pipeline.put(stage.name(), byStage.getOrDefault(stage, 0L));
            clientCount = byStage.values().stream().mapToLong(Long::longValue).sum();
        }

        return new DashboardSummaryDto(s.name(), projectCount, taskCount, tasksDone, clientCount, invoiceCount,
                paidRevenue, totalBudget, loggedValue, revenueByMonth, pipeline, invoicesByStatus, recent, review);
    }

    private BigDecimal loggedValue(Scope s) {
        BigDecimal total = BigDecimal.ZERO;
        for (Object[] row : queries.loggedMinutesByRate(s.agencyId(), s.name(), s.email(), s.memberId())) {
            total = total.add(LaborCost.of(((Number) row[1]).intValue(), (BigDecimal) row[0]));
        }
        return money(total);
    }

    private List<ProjectProgress> recentProjects(Scope s) {
        List<Long> ids = queries.projectIds(s.agencyId(), s.name(), s.email(), s.memberId(),
                PageRequest.of(0, RECENT_PROJECTS));
        if (ids.isEmpty()) return List.of();
        Map<Long, long[]> progress = new HashMap<>();
        for (Object[] row : queries.taskCountsByProjectAndStatus(s.agencyId(), s.name(), s.email(), s.memberId(), ids)) {
            long[] doneAndTotal = progress.computeIfAbsent((Long) row[0], k -> new long[2]);
            long count = ((Number) row[2]).longValue();
            doneAndTotal[1] += count;
            if (row[1] == TaskStatus.DONE) doneAndTotal[0] += count;
        }
        Map<Long, Project> byId = new HashMap<>();
        projectRepository.findAllById(ids).forEach(p -> byId.put(p.getId(), p));
        List<ProjectProgress> result = new ArrayList<>();
        for (Long id : ids) {
            Project p = byId.get(id);
            if (p == null) continue;
            long[] dt = progress.getOrDefault(id, new long[2]);
            result.add(new ProjectProgress(p.getId(), p.getTitle(), p.getClient().getCompanyName(),
                    s.seesMoney() ? p.getBudget() : null, p.getDeadline(), dt[0], dt[1]));
        }
        return result;
    }

    private List<StatusTotal> invoiceTotals(Scope s) {
        Map<String, StatusTotal> byStatus = new HashMap<>();
        for (Object[] row : queries.invoiceTotalsByStatus(s.agencyId(), s.name(), s.email())) {
            String status = ((InvoiceStatus) row[0]).name();
            byStatus.put(status, new StatusTotal(status, ((Number) row[1]).longValue(), money((BigDecimal) row[2])));
        }
        List<StatusTotal> ordered = new ArrayList<>();
        for (InvoiceStatus status : InvoiceStatus.values()) {
            if (s.role() == Role.CLIENT && status == InvoiceStatus.DRAFT) continue;
            ordered.add(byStatus.getOrDefault(status.name(), new StatusTotal(status.name(), 0, money(BigDecimal.ZERO))));
        }
        return ordered;
    }

    List<MonthValue> revenueByMonth(Scope s) {
        YearMonth current = YearMonth.now(clock);
        YearMonth first = current.minusMonths(MONTHS - 1L);
        Map<YearMonth, BigDecimal> buckets = new LinkedHashMap<>();
        for (int i = 0; i < MONTHS; i++) buckets.put(first.plusMonths(i), BigDecimal.ZERO);
        for (Object[] row : queries.paidInvoicesSince(s.agencyId(), s.name(), s.email(), InvoiceStatus.PAID,
                first.atDay(1).atStartOfDay())) {
            YearMonth month = YearMonth.from((LocalDateTime) row[0]);
            buckets.computeIfPresent(month, (k, v) -> v.add((BigDecimal) row[1]));
        }
        return buckets.entrySet().stream().map(e -> new MonthValue(e.getKey().toString(), money(e.getValue()))).toList();
    }

    private static <E extends Enum<E>> Map<E, Long> toEnumCounts(Class<E> type, List<Object[]> rows) {
        Map<E, Long> counts = new EnumMap<>(type);
        for (Object[] row : rows) {
            if (row[0] != null) counts.put(type.cast(row[0]), ((Number) row[1]).longValue());
        }
        return counts;
    }

    private static BigDecimal money(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(2, RoundingMode.HALF_UP);
    }
}
