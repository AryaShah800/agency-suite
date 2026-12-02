package com.freelancesuite.controller;

import com.freelancesuite.dto.AuditEventDto;
import com.freelancesuite.dto.PageResponse;
import org.springframework.web.bind.annotation.RequestParam;
import com.freelancesuite.security.UserPrincipal;
import com.freelancesuite.service.AuditEventService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/audit-events")
@PreAuthorize("hasRole('OWNER')")
public class AuditEventController {

    private final AuditEventService auditEventService;

    @Autowired
    public AuditEventController(AuditEventService auditEventService) {
        this.auditEventService = auditEventService;
    }

    @GetMapping
    public ResponseEntity<PageResponse<AuditEventDto>> getAuditFeed(@AuthenticationPrincipal UserPrincipal userPrincipal,
            @RequestParam(defaultValue = "0") int page, @RequestParam(required = false) Integer size) {
        return ResponseEntity.ok(auditEventService.getAuditFeedForAgency(userPrincipal.getAgencyId(), page, size));
    }
}
