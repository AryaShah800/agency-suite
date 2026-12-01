package com.freelancesuite.controller;

import com.freelancesuite.dto.ProposalDefaultsDto;
import com.freelancesuite.security.UserPrincipal;
import com.freelancesuite.service.AgencySettingsService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/agency/proposal-defaults")
@PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
public class AgencyProposalDefaultsController {
    private final AgencySettingsService settings;

    public AgencyProposalDefaultsController(AgencySettingsService settings) {
        this.settings = settings;
    }

    @GetMapping
    public ResponseEntity<ProposalDefaultsDto> getDefaults(@AuthenticationPrincipal UserPrincipal user) {
        return ResponseEntity.ok(settings.getProposalDefaults(user.getAgencyId()));
    }

    @PatchMapping
    @PreAuthorize("hasRole('OWNER')")
    public ResponseEntity<ProposalDefaultsDto> saveDefaults(@AuthenticationPrincipal UserPrincipal user,
            @Valid @RequestBody ProposalDefaultsDto defaults) {
        return ResponseEntity.ok(settings.saveProposalDefaults(user.getAgencyId(), defaults));
    }
}
