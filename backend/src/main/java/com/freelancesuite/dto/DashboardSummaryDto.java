package com.freelancesuite.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/**
 * Everything the dashboard shows, computed on the server with aggregate queries. Fields a role may not see are
 * null (budgets and logged value for staff, revenue for staff, the client pipeline for staff and clients).
 */
public record DashboardSummaryDto(
        String scope,
        long projectCount,
        long taskCount,
        long tasksDone,
        Long clientCount,
        Long invoiceCount,
        BigDecimal paidRevenue,
        BigDecimal totalBudget,
        BigDecimal loggedValue,
        List<MonthValue> revenueByMonth,
        Map<String, Long> pipeline,
        List<StatusTotal> invoicesByStatus,
        List<ProjectProgress> recentProjects,
        List<TaskRef> awaitingReview) {

    public record MonthValue(String month, BigDecimal value) {}

    public record StatusTotal(String status, long count, BigDecimal total) {}

    public record ProjectProgress(Long id, String title, String clientName, BigDecimal budget,
                                  java.time.LocalDate deadline, long tasksDone, long taskCount) {}

    public record TaskRef(Long id, String title, Long projectId, String projectTitle) {}
}
