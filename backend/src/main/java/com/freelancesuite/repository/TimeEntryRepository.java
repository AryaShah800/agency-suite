package com.freelancesuite.repository;

import com.freelancesuite.entity.TimeEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Collection;
import java.util.Optional;

@Repository
public interface TimeEntryRepository extends JpaRepository<TimeEntry, Long> {

    List<TimeEntry> findByTaskId(Long taskId);

    Optional<TimeEntry> findByUserIdAndEndTimeIsNull(Long userId);

    /** True when the user already has time logged (or a timer running) inside [start, end). */
    @Query("SELECT COUNT(e) > 0 FROM TimeEntry e WHERE e.user.id = :userId AND e.startTime < :end "
            + "AND (e.endTime IS NULL OR e.endTime > :start)")
    boolean existsOverlapping(@Param("userId") Long userId, @Param("start") java.time.LocalDateTime start,
                              @Param("end") java.time.LocalDateTime end);

    @Query("SELECT te FROM TimeEntry te WHERE te.task.project.id = :projectId AND (te.isBilled = false OR te.isBilled IS NULL) AND te.endTime IS NOT NULL")
    List<TimeEntry> findUnbilledTimeEntriesByProject(@Param("projectId") Long projectId);

    List<TimeEntry> findByTaskProjectId(Long projectId);

    /**
     * Completed minutes per (project, hourly rate). Money is computed in Java with
     * LaborCost so this total matches profitability and invoices exactly; SQL division
     * by 60.0 would make it a floating-point value.
     */
    @Query("SELECT te.task.project.id, te.user.hourlyRate, SUM(te.durationMinutes) " +
           "FROM TimeEntry te WHERE te.task.project.client.agency.id = :agencyId " +
           "AND te.task.project.id IN :projectIds AND te.endTime IS NOT NULL AND te.durationMinutes > 0 " +
           "GROUP BY te.task.project.id, te.user.hourlyRate")
    List<Object[]> sumLoggedMinutesByProjectAndRate(@Param("agencyId") Long agencyId,
                                            @Param("projectIds") Collection<Long> projectIds);

    long countByTaskProjectId(Long projectId);
    long countByTaskId(Long taskId);
}
