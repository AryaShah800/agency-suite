package com.freelancesuite.controller;

import com.freelancesuite.dto.DashboardSummaryDto;
import com.freelancesuite.security.UserPrincipal;
import com.freelancesuite.service.DashboardService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/dashboard")
@PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'MEMBER', 'CLIENT')")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    /** Role-scoped counts and totals; see {@link DashboardSummaryDto} for which fields each role receives. */
    @GetMapping("/summary")
    public ResponseEntity<DashboardSummaryDto> summary(@AuthenticationPrincipal UserPrincipal userPrincipal) {
        return ResponseEntity.ok(dashboardService.summaryFor(userPrincipal));
    }
}
