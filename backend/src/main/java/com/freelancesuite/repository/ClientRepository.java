package com.freelancesuite.repository;

import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Page;
import com.freelancesuite.entity.Client;
import com.freelancesuite.entity.enums.DealStage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ClientRepository extends JpaRepository<Client, Long> {
    List<Client> findByAgencyId(Long agencyId);
    List<Client> findByAgencyIdAndDealStage(Long agencyId, DealStage dealStage);
    Optional<Client> findByIdAndAgencyId(Long id, Long agencyId);
    Page<Client> findPageByAgencyId(Long agencyId, Pageable pageable);
    Page<Client> findPageByAgencyIdAndDealStage(Long agencyId, DealStage dealStage, Pageable pageable);
    Optional<Client> findByAgencyIdAndCompanyNameIgnoreCase(Long agencyId, String companyName);
}
