package com.freelancesuite.service;

import com.freelancesuite.dto.AgencyProfileDto;
import com.freelancesuite.dto.ProposalDefaultsDto;
import com.freelancesuite.entity.Agency;
import com.freelancesuite.repository.AgencyRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;

/** Reads and updates the calling agency's own billing profile and proposal defaults. */
@Service
public class AgencySettingsService {

    private final AgencyRepository agencies;

    public AgencySettingsService(AgencyRepository agencies) {
        this.agencies = agencies;
    }

    @Transactional(readOnly = true)
    public AgencyProfileDto getProfile(Long agencyId) {
        return toProfileDto(findAgency(agencyId));
    }

    @Transactional
    public AgencyProfileDto updateProfile(Long agencyId, AgencyProfileDto profile) {
        Agency agency = findAgency(agencyId);
        agency.setName(clean(profile.getName()));
        agency.setGstin(upper(profile.getGstin()));
        agency.setPan(upper(profile.getPan()));
        agency.setRegisteredAddress(clean(profile.getRegisteredAddress()));
        agency.setStateCode(clean(profile.getStateCode()));
        agency.setBankName(clean(profile.getBankName()));
        agency.setBankAccountNumber(clean(profile.getBankAccountNumber()));
        agency.setBankIfsc(upper(profile.getBankIfsc()));
        return toProfileDto(agencies.save(agency));
    }

    @Transactional(readOnly = true)
    public ProposalDefaultsDto getProposalDefaults(Long agencyId) {
        return toDefaultsDto(findAgency(agencyId));
    }

    @Transactional
    public ProposalDefaultsDto saveProposalDefaults(Long agencyId, ProposalDefaultsDto defaults) {
        Agency agency = findAgency(agencyId);
        agency.setTaxState(clean(defaults.getState()));
        agency.setGstRegistered(defaults.getIsGstRegistered());
        agency.setLutDetails(clean(defaults.getLutDetails()));
        agency.setLegalTemplate(clean(defaults.getLegalTemplate()));
        agency.setProposalDefaultsInitialized(true);
        return toDefaultsDto(agencies.save(agency));
    }

    private Agency findAgency(Long agencyId) {
        return agencies.findById(agencyId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Agency profile was not found"));
    }

    private static String clean(String value) {
        return value == null ? "" : value.trim();
    }

    private static String upper(String value) {
        return clean(value).toUpperCase(Locale.ROOT);
    }

    private static AgencyProfileDto toProfileDto(Agency agency) {
        return new AgencyProfileDto(agency.getName(), agency.getGstin(), agency.getPan(),
                agency.getRegisteredAddress(), agency.getStateCode(), agency.getBankName(),
                agency.getBankAccountNumber(), agency.getBankIfsc());
    }

    private static ProposalDefaultsDto toDefaultsDto(Agency agency) {
        ProposalDefaultsDto dto = new ProposalDefaultsDto();
        dto.setState(agency.getTaxState());
        dto.setIsGstRegistered(agency.isGstRegistered());
        dto.setLutDetails(agency.getLutDetails());
        dto.setLegalTemplate(agency.getLegalTemplate());
        dto.setInitialized(agency.isProposalDefaultsInitialized());
        return dto;
    }
}
