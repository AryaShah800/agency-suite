package com.freelancesuite.service;

import com.freelancesuite.exception.ResourceNotFoundException;

import com.freelancesuite.dto.AuthResponse;
import com.freelancesuite.dto.LoginRequest;
import com.freelancesuite.entity.AppUser;
import com.freelancesuite.repository.AgencyRepository;
import com.freelancesuite.repository.AppUserRepository;
import com.freelancesuite.security.JwtTokenProvider;
import com.freelancesuite.security.UserPrincipal;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Duration;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    private final AgencyRepository agencyRepository;
    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider tokenProvider;
    private final boolean demoProfile;

    // Keep account-level lockout state bounded when attackers submit random emails.
    private final Cache<String, FailedLoginState> failedLogins = Caffeine.newBuilder()
            .maximumSize(100_000)
            .expireAfterAccess(Duration.ofMinutes(30))
            .build();
    private static final int MAX_LOGIN_ATTEMPTS = 5;
    private static final long LOGIN_BLOCK_MS = 15 * 60 * 1000; // 15 minutes

    @Autowired
    public AuthService(AgencyRepository agencyRepository, AppUserRepository userRepository, PasswordEncoder passwordEncoder, AuthenticationManager authenticationManager, JwtTokenProvider tokenProvider, Environment environment) {
        this.agencyRepository = agencyRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.tokenProvider = tokenProvider;
        this.demoProfile = java.util.Arrays.asList(environment.getActiveProfiles()).contains("demo");
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        return login(request, "unknown");
    }

    /**
     * Failed attempts are counted per (client IP, email). Keying by email alone let anyone
     * lock a known user out of their account by sending five wrong passwords.
     */
    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request, String clientIp) {
        String email = normalizeEmail(request.getEmail());
        String lockoutKey = (clientIp == null || clientIp.isBlank() ? "unknown" : clientIp) + "|" + email;
        request.setEmail(email);
        long now = System.currentTimeMillis();
        // The public demo has one intentionally shared account. Account-wide
        // lockout would let any visitor block every other recruiter.
        boolean sharedDemoAccount = demoProfile && "demo@agency.test".equals(email);

        if (!sharedDemoAccount) {
            FailedLoginState failedLogin = failedLogins.getIfPresent(lockoutKey);
            if (failedLogin != null && now - failedLogin.lastFailureAtMillis() < LOGIN_BLOCK_MS) {
                if (failedLogin.attempts() >= MAX_LOGIN_ATTEMPTS) {
                    throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many failed sign-in attempts. Try again in 15 minutes.");
                }
            } else if (failedLogin != null) {
                failedLogins.invalidate(lockoutKey);
            }
        }

        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword())
            );
            // Success - reset attempts
            if (!sharedDemoAccount) failedLogins.invalidate(lockoutKey);
        } catch (org.springframework.security.core.AuthenticationException ex) {
            if (!sharedDemoAccount) {
                failedLogins.asMap().compute(lockoutKey, (key, current) -> {
                    if (current == null || now - current.lastFailureAtMillis() >= LOGIN_BLOCK_MS) {
                        return new FailedLoginState(1, now);
                    }
                    return new FailedLoginState(current.attempts() + 1, now);
                });
            }
            throw ex;
        }

        String token = tokenProvider.generateToken(authentication);
        UserPrincipal userPrincipal = (UserPrincipal) authentication.getPrincipal();
        AppUser user = userRepository.findById(userPrincipal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        return AuthResponse.builder()
                .token(token)
                .userId(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .role(user.getRole().name())
                .agencyId(user.getAgency().getId())
                .agencyName(user.getAgency().getName())
                .build();
    }

    private String normalizeEmail(String email) {
        return email == null ? null : email.trim().toLowerCase(java.util.Locale.ROOT);
    }

    private record FailedLoginState(int attempts, long lastFailureAtMillis) { }
}
