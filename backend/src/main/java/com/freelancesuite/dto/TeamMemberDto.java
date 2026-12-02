package com.freelancesuite.dto;

import com.freelancesuite.entity.enums.Role;

import java.math.BigDecimal;

public class TeamMemberDto {
    private Long id;
    private String name;
    private String email;
    private Role role;
    private boolean enabled;
    private BigDecimal hourlyRate;
    public TeamMemberDto() {}
    public TeamMemberDto(Long id, String name, String email, Role role, boolean enabled, BigDecimal hourlyRate) {
        this.id = id; this.name = name; this.email = email; this.role = role; this.enabled = enabled;
        this.hourlyRate = hourlyRate;
    }
    public Long getId() { return id; }
    public String getName() { return name; }
    public String getEmail() { return email; }
    public Role getRole() { return role; }
    public boolean isEnabled() { return enabled; }
    public BigDecimal getHourlyRate() { return hourlyRate; }
}
