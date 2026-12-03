package com.freelancesuite.service;

import com.freelancesuite.exception.ResourceNotFoundException;

import org.springframework.data.domain.Sort;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Page;
import com.freelancesuite.dto.PageResponse;
import com.freelancesuite.dto.PublishProposalRequest;
import com.freelancesuite.dto.ProposalListItemDto;
import com.freelancesuite.entity.Agency;
import com.freelancesuite.entity.Proposal;
import com.freelancesuite.entity.Client;
import com.freelancesuite.repository.AgencyRepository;
import com.freelancesuite.repository.ClientRepository;
import com.freelancesuite.repository.ProposalRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.time.LocalDateTime;
import java.util.UUID;
import java.util.List;
import org.jsoup.Jsoup;
import org.jsoup.safety.Safelist;

@Service
public class ProposalService {

    private final ProposalRepository proposalRepository;
    private final AgencyRepository agencyRepository;
    private final ClientRepository clientRepository;

    public ProposalService(ProposalRepository proposalRepository, AgencyRepository agencyRepository,
                           ClientRepository clientRepository) {
        this.proposalRepository = proposalRepository;
        this.clientRepository = clientRepository;
        this.agencyRepository = agencyRepository;
    }

    @Transactional
    public Proposal publishProposal(PublishProposalRequest req, Long agencyId) {
        Agency agency = agencyRepository.findById(agencyId)
                .orElseThrow(() -> new ResourceNotFoundException("Agency not found"));
        Client client = req.getClientId() == null ? null : clientRepository.findByIdAndAgencyId(req.getClientId(), agencyId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Client not found."));

        Proposal proposal = Proposal.builder()
                .agency(agency)
                .client(client)
                .clientName(req.getClientName().trim())
                .clientEmail(req.getClientEmail().trim().toLowerCase(java.util.Locale.ROOT))
                .projectScope(req.getProjectScope())
                .deliverables(req.getDeliverables())
                .paymentTerms(req.getPaymentTerms())
                .estimatedBudget(req.getTotalBudget())
                .documentHtml(sanitizeProposalHtml(req.getDocumentHtml()))
                .paymentMilestonesJson(req.getPaymentMilestonesJson())
                .shareToken(UUID.randomUUID().toString())
                .expiresAt(LocalDateTime.now().plusDays(14))
                .isSigned(false)
                .isConvertedToProject(false)
                .build();

        return proposalRepository.save(proposal);
    }

    static String sanitizeProposalHtml(String html) {
        Safelist safelist = Safelist.relaxed()
                .removeTags("iframe", "object", "embed", "form", "input", "button", "style", "link", "meta")
                .removeAttributes(":all", "style", "class", "id")
                .addAttributes("table", "border", "cellpadding", "cellspacing")
                .addAttributes("td", "colspan", "rowspan")
                .addAttributes("th", "colspan", "rowspan");
        return Jsoup.clean(html, safelist);
    }

    @Transactional(readOnly = true)
    public PageResponse<ProposalListItemDto> listForAgency(Long agencyId, int page, Integer size) {
        PageRequest request = PageRequest.of(Math.max(0, page), PageResponse.clampSize(size),
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        return PageResponse.of(proposalRepository.findPageByAgencyId(agencyId, request),
                proposal -> new ProposalListItemDto(
                        proposal.getId(),
                        proposal.getClientName(),
                        proposal.getProjectScope(),
                        proposal.getEstimatedBudget(),
                        proposal.isSigned(),
                        proposal.getSignatureName(),
                        proposal.getSignedAt(),
                        proposal.isConvertedToProject(),
                        proposal.getCreatedProjectId(),
                        proposal.getCreatedAt(),
                        proposal.getExpiresAt(),
                        proposal.isRevoked(),
                        proposal.getShareToken()));
    }

    @Transactional
    public void revokeProposal(Long proposalId, Long agencyId) {
        Proposal proposal = proposalRepository.findByIdAndAgencyId(proposalId, agencyId)
                .orElseThrow(() -> new ResourceNotFoundException("Proposal not found"));
        if (proposal.isSigned()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A signed proposal cannot be revoked.");
        }
        proposal.setRevoked(true);
        proposalRepository.save(proposal);
    }
}
