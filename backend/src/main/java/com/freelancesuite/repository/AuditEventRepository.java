package com.freelancesuite.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import com.freelancesuite.entity.AuditEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AuditEventRepository extends JpaRepository<AuditEvent, Long> {
    Page<AuditEvent> findByAgencyIdOrderByTimestampDescIdDesc(Long agencyId, Pageable pageable);
}
