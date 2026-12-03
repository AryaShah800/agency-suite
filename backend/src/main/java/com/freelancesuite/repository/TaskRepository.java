package com.freelancesuite.repository;

import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Page;
import com.freelancesuite.entity.Task;
import com.freelancesuite.entity.enums.TaskStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TaskRepository extends JpaRepository<Task, Long> {
    List<Task> findByProjectId(Long projectId);
    List<Task> findByProjectIdAndAssignedToId(Long projectId, Long userId);
    List<Task> findByProjectIdAndStatus(Long projectId, TaskStatus status);
    List<Task> findByAssignedToId(Long userId);

    @Query("SELECT t FROM Task t WHERE t.project.client.agency.id = :agencyId")
    List<Task> findByAgencyId(@Param("agencyId") Long agencyId);

    long countByProjectId(Long projectId);

    @Query(value = "SELECT t FROM Task t WHERE t.project.client.agency.id = :agencyId",
            countQuery = "SELECT COUNT(t) FROM Task t WHERE t.project.client.agency.id = :agencyId")
    Page<Task> findPageByAgencyId(@Param("agencyId") Long agencyId, Pageable pageable);

    Page<Task> findPageByAssignedToId(Long userId, Pageable pageable);

    @Query(value = "SELECT t FROM Task t WHERE t.project.client.agency.id = :agencyId "
            + "AND LOWER(t.project.client.email) = LOWER(:email) AND t.isClientVisible = true",
            countQuery = "SELECT COUNT(t) FROM Task t WHERE t.project.client.agency.id = :agencyId "
            + "AND LOWER(t.project.client.email) = LOWER(:email) AND t.isClientVisible = true")
    Page<Task> findClientVisiblePage(@Param("agencyId") Long agencyId, @Param("email") String email, Pageable pageable);
    boolean existsByProjectIdAndAssignedToId(Long projectId, Long userId);

    @Query("SELECT t FROM Task t WHERE t.project.client.agency.id = :agencyId AND LOWER(t.project.client.email) = LOWER(:email) AND t.isClientVisible = true")
    List<Task> findClientVisibleTasksByAgencyIdAndClientEmailIgnoreCase(@Param("agencyId") Long agencyId, @Param("email") String email);
}
