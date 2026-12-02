package com.freelancesuite.repository;

import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Page;
import com.freelancesuite.entity.Project;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.data.jpa.repository.EntityGraph;

import java.util.List;
import java.util.Optional;

@Repository
public interface ProjectRepository extends JpaRepository<Project, Long> {

    @EntityGraph(attributePaths = {"teamMembers"})
    @Query("SELECT p FROM Project p WHERE p.client.agency.id = :agencyId")
    List<Project> findByAgencyId(@Param("agencyId") Long agencyId);

    List<Project> findByClientId(Long clientId);

    @EntityGraph(attributePaths = {"teamMembers", "client"})
    @Query("SELECT p FROM Project p WHERE p.client.agency.id = :agencyId AND EXISTS "
            + "(SELECT 1 FROM Task t WHERE t.project = p AND t.assignedTo.id = :userId)")
    List<Project> findAssignedProjectsByAgencyAndUser(@Param("agencyId") Long agencyId, @Param("userId") Long userId);

    @Query("SELECT p FROM Project p WHERE p.id = :id AND p.client.agency.id = :agencyId")
    Optional<Project> findByIdAndAgencyId(@Param("id") Long id, @Param("agencyId") Long agencyId);

    long countByClientId(Long clientId);

    // Paged variants: no collection fetch here (it would force in-memory paging); team members are
    // batch-loaded via hibernate.default_batch_fetch_size instead.
    @Query(value = "SELECT p FROM Project p WHERE p.client.agency.id = :agencyId",
            countQuery = "SELECT COUNT(p) FROM Project p WHERE p.client.agency.id = :agencyId")
    Page<Project> findPageByAgencyId(@Param("agencyId") Long agencyId, Pageable pageable);

    @Query(value = "SELECT p FROM Project p WHERE p.client.agency.id = :agencyId AND EXISTS "
            + "(SELECT 1 FROM Task t WHERE t.project = p AND t.assignedTo.id = :userId)",
            countQuery = "SELECT COUNT(p) FROM Project p WHERE p.client.agency.id = :agencyId AND EXISTS "
            + "(SELECT 1 FROM Task t WHERE t.project = p AND t.assignedTo.id = :userId)")
    Page<Project> findAssignedPageByAgencyAndUser(@Param("agencyId") Long agencyId, @Param("userId") Long userId,
                                                  Pageable pageable);

    @Query(value = "SELECT p FROM Project p WHERE p.client.agency.id = :agencyId AND LOWER(p.client.email) = LOWER(:email)",
            countQuery = "SELECT COUNT(p) FROM Project p WHERE p.client.agency.id = :agencyId AND LOWER(p.client.email) = LOWER(:email)")
    Page<Project> findPageByAgencyIdAndClientEmail(@Param("agencyId") Long agencyId, @Param("email") String email,
                                                   Pageable pageable);

    @EntityGraph(attributePaths = {"teamMembers"})
    @Query("SELECT p FROM Project p WHERE p.client.agency.id = :agencyId AND LOWER(p.client.email) = LOWER(:email)")
    List<Project> findByAgencyIdAndClientEmailIgnoreCase(@Param("agencyId") Long agencyId, @Param("email") String email);
}
