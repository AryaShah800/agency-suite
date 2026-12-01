package com.freelancesuite.controller;

import com.freelancesuite.dto.AgencyProfileDto;
import com.freelancesuite.security.UserPrincipal;
import com.freelancesuite.service.AgencySettingsService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/agency/profile")
@PreAuthorize("hasRole('OWNER')")
public class AgencyProfileController {
    private final AgencySettingsService settings;

    public AgencyProfileController(AgencySettingsService settings) {
        this.settings = settings;
    }

    @GetMapping
    public ResponseEntity<AgencyProfileDto> getProfile(@AuthenticationPrincipal UserPrincipal user) {
        return ResponseEntity.ok(settings.getProfile(user.getAgencyId()));
    }

    @PutMapping
    public ResponseEntity<AgencyProfileDto> updateProfile(
            @AuthenticationPrincipal UserPrincipal user, @Valid @RequestBody AgencyProfileDto profile) {
        return ResponseEntity.ok(settings.updateProfile(user.getAgencyId(), profile));
    }
}
