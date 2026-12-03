package com.freelancesuite.service;

import com.freelancesuite.exception.ResourceNotFoundException;

import org.springframework.data.domain.Sort;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Page;
import com.freelancesuite.dto.PageResponse;
import com.freelancesuite.dto.ClientDto;
import com.freelancesuite.entity.Agency;
import com.freelancesuite.entity.Client;
import com.freelancesuite.entity.enums.DealStage;
import com.freelancesuite.repository.AgencyRepository;
import com.freelancesuite.repository.ClientRepository;
import com.freelancesuite.repository.ProjectRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class ClientService {

    private final ClientRepository clientRepository;
    private final AgencyRepository agencyRepository;
    private final ProjectRepository projectRepository;

    @Autowired
    public ClientService(ClientRepository clientRepository, AgencyRepository agencyRepository, ProjectRepository projectRepository) {
        this.clientRepository = clientRepository;
        this.agencyRepository = agencyRepository;
        this.projectRepository = projectRepository;
    }

    public PageResponse<ClientDto> getAllClients(Long agencyId, DealStage dealStage, int page, Integer size) {
        PageRequest request = PageRequest.of(Math.max(0, page), PageResponse.clampSize(size),
                Sort.by("companyName").and(Sort.by("id")));
        Page<Client> clients = dealStage != null
                ? clientRepository.findPageByAgencyIdAndDealStage(agencyId, dealStage, request)
                : clientRepository.findPageByAgencyId(agencyId, request);
        return PageResponse.of(clients, this::mapToDto);
    }

    public ClientDto getClientById(Long id, Long agencyId) {
        Client client = clientRepository.findByIdAndAgencyId(id, agencyId)
                .orElseThrow(() -> new ResourceNotFoundException("Client not found"));
        return mapToDto(client);
    }

    @Transactional
    public ClientDto createClient(ClientDto dto, Long agencyId) {
        Agency agency = agencyRepository.findById(agencyId)
                .orElseThrow(() -> new ResourceNotFoundException("Agency not found"));

        Client client = Client.builder()
                .agency(agency)
                .companyName(dto.getCompanyName())
                .contactPerson(dto.getContactPerson())
                .email(dto.getEmail())
                .phone(dto.getPhone())
                .gstin(dto.getGstin())
                .dealStage(dto.getDealStage() != null ? dto.getDealStage() : DealStage.LEAD)
                .build();

        client = clientRepository.save(client);
        return mapToDto(client);
    }

    @Transactional
    public ClientDto updateClient(Long id, ClientDto dto, Long agencyId) {
        Client client = clientRepository.findByIdAndAgencyId(id, agencyId)
                .orElseThrow(() -> new ResourceNotFoundException("Client not found"));

        client.setCompanyName(dto.getCompanyName());
        client.setContactPerson(dto.getContactPerson());
        client.setEmail(dto.getEmail());
        client.setPhone(dto.getPhone());
        client.setGstin(dto.getGstin());
        if (dto.getDealStage() != null) {
            client.setDealStage(dto.getDealStage());
        }

        return mapToDto(clientRepository.save(client));
    }

    @Transactional
    public ClientDto updateDealStage(Long id, DealStage dealStage, Long agencyId) {
        Client client = clientRepository.findByIdAndAgencyId(id, agencyId)
                .orElseThrow(() -> new ResourceNotFoundException("Client not found"));

        client.setDealStage(dealStage);
        return mapToDto(clientRepository.save(client));
    }

    @Transactional
    public void deleteClient(Long id, Long agencyId) {
        Client client = clientRepository.findByIdAndAgencyId(id, agencyId)
                .orElseThrow(() -> new ResourceNotFoundException("Client not found"));

        long projectCount = projectRepository.countByClientId(id);
        if (projectCount > 0) {
            throw new IllegalArgumentException(
                    "Cannot delete client with " + projectCount + " existing project(s). Delete or reassign them first.");
        }

        clientRepository.delete(client);
    }

    private ClientDto mapToDto(Client client) {
        return ClientDto.builder()
                .id(client.getId())
                .companyName(client.getCompanyName())
                .contactPerson(client.getContactPerson())
                .email(client.getEmail())
                .phone(client.getPhone())
                .gstin(client.getGstin())
                .dealStage(client.getDealStage())
                .createdAt(client.getCreatedAt())
                .build();
    }
}
