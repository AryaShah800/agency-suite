package com.freelancesuite.service;

import com.freelancesuite.dto.OfflineTimeSessionRequest;
import com.freelancesuite.dto.TimeEntryDto;
import com.freelancesuite.exception.ResourceNotFoundException;
import com.freelancesuite.entity.AppUser;
import com.freelancesuite.entity.Task;
import com.freelancesuite.entity.TimeEntry;
import com.freelancesuite.repository.AppUserRepository;
import com.freelancesuite.repository.TaskRepository;
import com.freelancesuite.repository.TimeEntryRepository;
import com.freelancesuite.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.LocalDateTime;
import java.util.Optional;

@Service
public class TimeEntryService {

    private final TimeEntryRepository timeEntryRepository;
    private final TaskRepository taskRepository;
    private final AppUserRepository userRepository;
    /** Offline sessions older than this are rejected: they cannot be checked against what was billed since. */
    static final Duration MAX_OFFLINE_AGE = Duration.ofDays(7);
    static final Duration MAX_SESSION = Duration.ofHours(12);
    /** Allowance for a browser clock that runs slightly ahead of the server. */
    static final Duration CLOCK_SKEW = Duration.ofMinutes(2);
    Clock clock = Clock.systemDefaultZone();

    @Autowired
    public TimeEntryService(TimeEntryRepository timeEntryRepository, TaskRepository taskRepository, AppUserRepository userRepository) {
        this.timeEntryRepository = timeEntryRepository;
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public Optional<TimeEntryDto> getActiveTimer(UserPrincipal userPrincipal) {
        return timeEntryRepository.findByUserIdAndEndTimeIsNull(userPrincipal.getId())
                .map(this::mapToDto);
    }

    @Transactional
    public TimeEntryDto startTimer(Long taskId, UserPrincipal userPrincipal) {
        Task task = trackableTask(taskId, userPrincipal);

        // Starting a new timer switches tasks: the user's running timer is stopped first.
        Optional<TimeEntry> runningTimer = timeEntryRepository.findByUserIdAndEndTimeIsNull(userPrincipal.getId());
        if (runningTimer.isPresent()) {
            stopTimer(runningTimer.get().getId(), userPrincipal);
        }

        AppUser user = userRepository.findById(userPrincipal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        TimeEntry entry = TimeEntry.builder()
                .task(task)
                .user(user)
                .startTime(LocalDateTime.now())
                .isBilled(false)
                .build();

        entry = timeEntryRepository.save(entry);
        return mapToDto(entry);
    }

    @Transactional
    public TimeEntryDto stopTimer(Long entryId, UserPrincipal userPrincipal) {
        TimeEntry entry = timeEntryRepository.findById(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("Time entry not found"));

        if (!entry.getUser().getId().equals(userPrincipal.getId())) {
            throw new org.springframework.security.access.AccessDeniedException("Unauthorized time entry modification");
        }

        if (Boolean.TRUE.equals(entry.getIsBilled())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Time entry already billed");
        }
        if (entry.getEndTime() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Timer already stopped");
        }

        LocalDateTime now = LocalDateTime.now();
        entry.setEndTime(now);
        long minutes = Duration.between(entry.getStartTime(), now).toMinutes();
        int finalMinutes = (int) Math.max(1, Math.min(minutes, 1440)); // Max 24 hours
        entry.setDurationMinutes(finalMinutes);

        Task task = entry.getTask();
        double currentActual = task.getActualHours() != null ? task.getActualHours() : 0.0;
        task.setActualHours(currentActual + (finalMinutes / 60.0));
        taskRepository.save(task);

        entry = timeEntryRepository.save(entry);
        return mapToDto(entry);
    }

    /**
     * Records a timer the user ran while offline, using the times the browser captured. The session must be
     * in the recent past, at most {@link #MAX_SESSION} long, and must not overlap time already logged.
     */
    @Transactional
    public TimeEntryDto recordOfflineSession(OfflineTimeSessionRequest req, UserPrincipal userPrincipal) {
        Task task = trackableTask(req.taskId(), userPrincipal);
        Instant now = clock.instant();
        if (!req.endedAt().isAfter(req.startedAt())) {
            throw new IllegalArgumentException("The session must end after it starts.");
        }
        if (req.endedAt().isAfter(now.plus(CLOCK_SKEW))) {
            throw new IllegalArgumentException("The session cannot end in the future.");
        }
        if (req.startedAt().isBefore(now.minus(MAX_OFFLINE_AGE))) {
            throw new IllegalArgumentException("Offline sessions older than 7 days cannot be synced.");
        }
        if (Duration.between(req.startedAt(), req.endedAt()).compareTo(MAX_SESSION) > 0) {
            throw new IllegalArgumentException("A single session cannot be longer than 12 hours.");
        }
        ZoneId zone = clock.getZone();
        LocalDateTime start = LocalDateTime.ofInstant(req.startedAt(), zone);
        LocalDateTime end = LocalDateTime.ofInstant(min(req.endedAt(), now), zone);
        if (timeEntryRepository.existsOverlapping(userPrincipal.getId(), start, end)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This session overlaps time you already logged.");
        }
        AppUser user = userRepository.findById(userPrincipal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        int minutes = (int) Math.max(1, Duration.between(start, end).toMinutes());
        TimeEntry entry = TimeEntry.builder().task(task).user(user).startTime(start).endTime(end)
                .durationMinutes(minutes).isBilled(false).build();
        double currentActual = task.getActualHours() != null ? task.getActualHours() : 0.0;
        task.setActualHours(currentActual + (minutes / 60.0));
        taskRepository.save(task);
        return mapToDto(timeEntryRepository.save(entry));
    }

    private static Instant min(Instant a, Instant b) {
        return a.isBefore(b) ? a : b;
    }

    private Task trackableTask(Long taskId, UserPrincipal userPrincipal) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));
        if (!task.getProject().getClient().getAgency().getId().equals(userPrincipal.getAgencyId())) {
            throw new ResourceNotFoundException("Task not found");
        }
        if (userPrincipal.getRole() == com.freelancesuite.entity.enums.Role.MEMBER
                && (task.getAssignedTo() == null || !task.getAssignedTo().getId().equals(userPrincipal.getId()))) {
            throw new org.springframework.security.access.AccessDeniedException("You can only track time on your assigned tasks.");
        }
        if (com.freelancesuite.entity.enums.TaskStatus.DONE.equals(task.getStatus())) {
            throw new IllegalArgumentException("Cannot track time on a completed task");
        }
        return task;
    }

    private TimeEntryDto mapToDto(TimeEntry entry) {
        return TimeEntryDto.builder()
                .id(entry.getId())
                .taskId(entry.getTask().getId())
                .taskTitle(entry.getTask().getTitle())
                .userId(entry.getUser().getId())
                .userName(entry.getUser().getName())
                .startTime(entry.getStartTime())
                .endTime(entry.getEndTime())
                .durationMinutes(entry.getDurationMinutes())
                .isBilled(entry.getIsBilled())
                .build();
    }
}
