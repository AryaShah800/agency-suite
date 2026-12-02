package com.freelancesuite.repository;

import com.freelancesuite.entity.enums.InvoiceStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Page;
import com.freelancesuite.entity.Invoice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.data.jpa.repository.EntityGraph;

import java.util.List;
import java.util.Optional;

@Repository
public interface InvoiceRepository extends JpaRepository<Invoice, Long> {
    Optional<Invoice> findByInvoiceNumber(String invoiceNumber);

    @EntityGraph(attributePaths = {"project.client.agency"})
    @Query("SELECT i FROM Invoice i WHERE i.id = :id")
    Optional<Invoice> findByIdWithProjectOwnership(@Param("id") Long id);

    @EntityGraph(attributePaths = {"lineItems"})
    @Query("SELECT i FROM Invoice i WHERE i.project.client.agency.id = :agencyId")
    List<Invoice> findByAgencyId(@Param("agencyId") Long agencyId);

    @EntityGraph(attributePaths = {"lineItems"})
    @Query("SELECT i FROM Invoice i WHERE i.project.client.agency.id = :agencyId AND LOWER(i.project.client.email) = LOWER(:email)")
    List<Invoice> findByAgencyIdAndClientEmailIgnoreCase(@Param("agencyId") Long agencyId, @Param("email") String email);

    long countByProjectId(Long projectId);

    @Query(value = "SELECT i FROM Invoice i WHERE i.project.client.agency.id = :agencyId",
            countQuery = "SELECT COUNT(i) FROM Invoice i WHERE i.project.client.agency.id = :agencyId")
    Page<Invoice> findPageByAgencyId(@Param("agencyId") Long agencyId, Pageable pageable);

    /** Clients never see drafts; the filter lives in the query so page sizes and totals stay correct. */
    @Query(value = "SELECT i FROM Invoice i WHERE i.project.client.agency.id = :agencyId "
            + "AND LOWER(i.project.client.email) = LOWER(:email) AND i.status <> :hidden",
            countQuery = "SELECT COUNT(i) FROM Invoice i WHERE i.project.client.agency.id = :agencyId "
            + "AND LOWER(i.project.client.email) = LOWER(:email) AND i.status <> :hidden")
    Page<Invoice> findPageForClient(@Param("agencyId") Long agencyId, @Param("email") String email,
                                    @Param("hidden") InvoiceStatus hidden, Pageable pageable);
}
