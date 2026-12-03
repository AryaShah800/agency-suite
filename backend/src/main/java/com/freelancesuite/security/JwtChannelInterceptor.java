package com.freelancesuite.security;

import com.freelancesuite.entity.enums.Role;
import com.freelancesuite.repository.ProjectRepository;
import com.freelancesuite.repository.TaskRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.NonNull;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Without this, /ws/** is permitAll at the HTTP layer (required for the SockJS
 * handshake) but nothing validated *who* was on the other end of a STOMP
 * CONNECT — any client on an allowed origin could open a session and
 * subscribe to any project's comment stream. This closes that gap:
 *   - CONNECT requires a valid Bearer JWT in the STOMP "Authorization" header.
 *   - SUBSCRIBE allows only the task and comment project feeds for internal
 *     users in the project's agency; all other destinations are denied.
 */
@Component
public class JwtChannelInterceptor implements ChannelInterceptor {

    private static final Pattern PROJECT_SECURED_TOPIC =
            Pattern.compile("^/topic/project/(\\d+)(/comments)?$");

    private final JwtTokenProvider tokenProvider;
    private final CustomUserDetailsService userDetailsService;
    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;

    @Autowired
    public JwtChannelInterceptor(JwtTokenProvider tokenProvider,
                                  CustomUserDetailsService userDetailsService,
                                  ProjectRepository projectRepository,
                                  TaskRepository taskRepository) {
        this.tokenProvider = tokenProvider;
        this.userDetailsService = userDetailsService;
        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
    }

    @Override
    public Message<?> preSend(@NonNull Message<?> message, @NonNull MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null) {
            return message;
        }

        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            Authentication authentication = authenticate(accessor);
            accessor.setUser(authentication);
        } else if (StompCommand.SEND.equals(accessor.getCommand())) {
            // The app has no client-to-server STOMP handlers. In particular,
            // never let clients publish directly to /topic broker destinations.
            throw new AccessDeniedException("Clients cannot publish WebSocket messages");
        } else if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
            authorizeSubscription(accessor);
        }

        return message;
    }

    private Authentication authenticate(StompHeaderAccessor accessor) {
        String token = extractBearerToken(accessor);
        if (token == null || !tokenProvider.validateToken(token)) {
            throw new BadCredentialsException("A valid session is required to open a live connection");
        }
        Long userId = tokenProvider.getUserIdFromJWT(token);
        UserDetails userDetails = userDetailsService.loadUserById(userId);
        if (!(userDetails instanceof UserPrincipal principal)
                || !principal.isEnabled()
                || tokenProvider.getTokenVersionFromJWT(token) != principal.getTokenVersion()) {
            throw new BadCredentialsException("This session has expired. Sign in again.");
        }
        return new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
    }

    private void authorizeSubscription(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        if (destination == null) {
            throw new AccessDeniedException("A subscription destination is required");
        }
        Object principalObject = accessor.getUser();
        if (!(principalObject instanceof UsernamePasswordAuthenticationToken authentication)
                || !(authentication.getPrincipal() instanceof UserPrincipal userPrincipal)) {
            throw new AccessDeniedException("You must be authenticated to subscribe to this topic");
        }
        Matcher matcher = PROJECT_SECURED_TOPIC.matcher(destination);
        if (!matcher.matches()) {
            throw new AccessDeniedException("This subscription destination is not allowed");
        }

        // Both feeds include tasks hidden from clients, including their comment
        // content. Even the project's own client cannot safely join these feeds.
        // ADMIN is the sales role (clients and proposals) and cannot read tasks over
        // REST either, so it is kept out of the live task feeds too.
        Role role = userPrincipal.getRole();
        if (role != Role.OWNER && role != Role.MEMBER) {
            throw new AccessDeniedException("This live feed is available to internal users only");
        }

        Long projectId;
        try {
            projectId = Long.valueOf(matcher.group(1));
        } catch (NumberFormatException ex) {
            throw new AccessDeniedException("Invalid project subscription destination");
        }
        if (projectRepository.findByIdAndAgencyId(projectId, userPrincipal.getAgencyId()).isEmpty()) {
            throw new AccessDeniedException("You cannot subscribe to this project's live feeds");
        }
        // Staff see only projects with a task assigned to them over REST; the live feeds follow the same rule.
        if (role == Role.MEMBER && !taskRepository.existsByProjectIdAndAssignedToId(projectId, userPrincipal.getId())) {
            throw new AccessDeniedException("You can only follow projects with work assigned to you");
        }
    }

    private String extractBearerToken(StompHeaderAccessor accessor) {
        List<String> authHeaders = accessor.getNativeHeader("Authorization");
        if (authHeaders == null || authHeaders.isEmpty()) {
            return null;
        }
        String header = authHeaders.get(0);
        if (header != null && header.startsWith("Bearer ")) {
            return header.substring(7);
        }
        return null;
    }
}
