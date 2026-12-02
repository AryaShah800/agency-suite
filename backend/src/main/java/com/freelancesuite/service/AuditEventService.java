package com.freelancesuite.service;

import com.freelancesuite.dto.AuditEventDto;
import com.freelancesuite.dto.PageResponse;
import org.springframework.data.domain.PageRequest;
import com.freelancesuite.entity.Agency;
import com.freelancesuite.entity.AuditEvent;
import com.freelancesuite.repository.AgencyRepository;
import com.freelancesuite.repository.AuditEventRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class AuditEventService {

    private final AuditEventRepository auditEventRepository;
    private final AgencyRepository agencyRepository;

    @Autowired
    public AuditEventService(AuditEventRepository auditEventRepository, AgencyRepository agencyRepository) {
        this.auditEventRepository = auditEventRepository;
        this.agencyRepository = agencyRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditEventDto> getAuditFeedForAgency(Long agencyId, int page, Integer size) {
        return PageResponse.of(auditEventRepository.findByAgencyIdOrderByTimestampDescIdDesc(agencyId,
                PageRequest.of(Math.max(0, page), PageResponse.clampSize(size))), this::mapToDto);
    }

    /**
     * Writes the audit row in the caller's transaction, so it commits exactly when the
     * audited change commits. A failed insert used to be caught and printed, but the
     * repository call had already marked the shared transaction rollback-only, so the
     * catch only hid the real cause of the rollback.
     */
    @Transactional
    public void logEvent(Long agencyId, String actor, String action, String details) {
        Agency agency = agencyRepository.getReferenceById(agencyId);
        auditEventRepository.save(AuditEvent.builder()
                .agency(agency)
                .actor(actor)
                .action(action)
                .details(details)
                .build());
    }

    private AuditEventDto mapToDto(AuditEvent event) {
        return AuditEventDto.builder()
                .id(event.getId())
                .agencyId(event.getAgency().getId())
                .actor(event.getActor())
                .action(event.getAction())
                .details(event.getDetails())
                .timestamp(event.getTimestamp())
                .build();
    }
}
