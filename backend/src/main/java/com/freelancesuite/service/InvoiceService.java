package com.freelancesuite.service;

import com.freelancesuite.dto.InvoiceDto;
import com.freelancesuite.dto.InvoiceLineItemDto;
import com.freelancesuite.entity.*;
import com.freelancesuite.entity.enums.InvoiceStatus;
import com.freelancesuite.repository.*;
import com.freelancesuite.security.UserPrincipal;
import com.freelancesuite.util.LaborCost;
import com.freelancesuite.util.PdfGeneratorUtil;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
public class InvoiceService {

    private final InvoiceRepository invoiceRepository;
    private final ProjectRepository projectRepository;
    private final TimeEntryRepository timeEntryRepository;

    private final Cache<Long, PdfRateWindow> pdfRequestWindows = Caffeine.newBuilder()
            .maximumSize(100_000)
            .expireAfterAccess(Duration.ofMinutes(2))
            .build();
    private static final int MAX_PDF_REQUESTS = 10;
    private static final long PDF_RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute

    @Autowired
    public InvoiceService(InvoiceRepository invoiceRepository, ProjectRepository projectRepository, TimeEntryRepository timeEntryRepository) {
        this.invoiceRepository = invoiceRepository;
        this.projectRepository = projectRepository;
        this.timeEntryRepository = timeEntryRepository;
    }

    @Transactional(readOnly = true)
    public List<InvoiceDto> getInvoicesForUser(UserPrincipal userPrincipal) {
        List<Invoice> invoices;
        boolean isClient = userPrincipal.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_CLIENT"));

        if (isClient) {
            invoices = invoiceRepository.findByAgencyIdAndClientEmailIgnoreCase(
                    userPrincipal.getAgencyId(), userPrincipal.getEmail());
        } else {
            invoices = invoiceRepository.findByAgencyId(userPrincipal.getAgencyId());
        }

        return invoices.stream()
                .filter(invoice -> !isClient || invoice.getStatus() != InvoiceStatus.DRAFT)
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public InvoiceDto getInvoiceById(Long id, UserPrincipal userPrincipal) {
        return mapToDto(requireAccessibleInvoice(id, userPrincipal));
    }

    @Transactional
    public InvoiceDto createInvoice(InvoiceDto dto, Long agencyId) {
        Project project = projectRepository.findByIdAndAgencyId(dto.getProjectId(), agencyId)
                .orElseThrow(() -> new IllegalArgumentException("Project not found"));

        List<InvoiceLineItem> lineItems = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;

        if (dto.getLineItems() != null) {
            for (InvoiceLineItemDto itemDto : dto.getLineItems()) {
                BigDecimal itemAmount = itemDto.getUnitPrice().multiply(BigDecimal.valueOf(itemDto.getQuantity()));
                subtotal = subtotal.add(itemAmount);

                InvoiceLineItem item = InvoiceLineItem.builder()
                        .description(itemDto.getDescription())
                        .quantity(itemDto.getQuantity())
                        .unitPrice(itemDto.getUnitPrice())
                        .amount(itemAmount)
                        .build();
                lineItems.add(item);
            }
        }

        // Multi-State GST Tax Engine logic
        TaxBreakdown tax = calculateMultiStateGst(subtotal, project);

        Invoice invoice = Invoice.builder()
                .project(project)
                .invoiceNumber("INV-" + LocalDate.now().getYear() + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase())
                .subtotal(subtotal)
                .cgst(tax.cgst)
                .sgst(tax.sgst)
                .igst(tax.igst)
                .totalAmount(tax.totalAmount)
                .status(InvoiceStatus.DRAFT)
                .dueDate(dto.getDueDate() != null ? dto.getDueDate() : LocalDate.now().plusDays(14))
                .build();

        for (InvoiceLineItem item : lineItems) {
            item.setInvoice(invoice);
        }
        invoice.setLineItems(lineItems);

        invoice = invoiceRepository.save(invoice);
        return mapToDto(invoice);
    }

    @Transactional
    public InvoiceDto generateFromUnbilledTime(Long projectId, Long agencyId) {
        Project project = projectRepository.findByIdAndAgencyId(projectId, agencyId)
                .orElseThrow(() -> new IllegalArgumentException("Project not found"));

        List<TimeEntry> unbilled = timeEntryRepository.findUnbilledTimeEntriesByProject(projectId);
        if (unbilled.isEmpty()) {
            throw new IllegalArgumentException("No unbilled time entries found for this project.");
        }

        List<InvoiceLineItem> lineItems = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;

        for (TimeEntry te : unbilled) {
            BigDecimal rate = te.getUser() != null ? te.getUser().getHourlyRate() : null;
            if (!LaborCost.hasRate(rate)) {
                String who = te.getUser() != null ? te.getUser().getName() : "an unassigned user";
                throw new IllegalArgumentException("Set an hourly rate for " + who
                        + " before invoicing their logged time.");
            }
            BigDecimal amount = LaborCost.of(te.getDurationMinutes(), rate);
            subtotal = subtotal.add(amount);

            InvoiceLineItem item = InvoiceLineItem.builder()
                    .description("Logged Work: " + te.getTask().getTitle() + " (" + LaborCost.hours(te.getDurationMinutes())
                            + " hrs @ ₹" + rate.stripTrailingZeros().toPlainString() + "/hr)")
                    .quantity(1)
                    .unitPrice(amount)
                    .amount(amount)
                    .build();
            lineItems.add(item);
        }

        // Multi-State GST Tax Engine logic
        TaxBreakdown tax = calculateMultiStateGst(subtotal, project);

        Invoice invoice = Invoice.builder()
                .project(project)
                .invoiceNumber("INV-TIME-" + LocalDate.now().getYear() + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase())
                .subtotal(subtotal)
                .cgst(tax.cgst)
                .sgst(tax.sgst)
                .igst(tax.igst)
                .totalAmount(tax.totalAmount)
                .status(InvoiceStatus.DRAFT)
                .dueDate(LocalDate.now().plusDays(14))
                .build();

        for (InvoiceLineItem item : lineItems) {
            item.setInvoice(invoice);
        }
        invoice.setLineItems(lineItems);
        invoice = invoiceRepository.save(invoice);

        // Mark time entries as billed
        for (TimeEntry te : unbilled) {
            te.setIsBilled(true);
            te.setInvoice(invoice);
            timeEntryRepository.save(te);
        }

        return mapToDto(invoice);
    }

    @Transactional
    public InvoiceDto updateInvoiceStatus(Long id, InvoiceStatus status, Long agencyId) {
        Invoice invoice = invoiceRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Invoice not found"));

        if (!invoice.getProject().getClient().getAgency().getId().equals(agencyId)) {
            throw new org.springframework.security.access.AccessDeniedException("You cannot update this invoice");
        }

        boolean validTransition = switch (invoice.getStatus()) {
            case DRAFT -> status == InvoiceStatus.SENT;
            case SENT -> status == InvoiceStatus.PAID || status == InvoiceStatus.OVERDUE;
            case OVERDUE -> status == InvoiceStatus.PAID || status == InvoiceStatus.SENT;
            case PAID -> status == InvoiceStatus.PAID;
        };
        if (!validTransition) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Invoice status cannot change from " + invoice.getStatus() + " to " + status);
        }

        invoice.setStatus(status);
        invoice = invoiceRepository.save(invoice);
        return mapToDto(invoice);
    }

    @Transactional(readOnly = true)
    public ByteArrayInputStream generatePdfStream(Long id, UserPrincipal userPrincipal) {
        Invoice invoice = requireAccessibleInvoice(id, userPrincipal);
        enforcePdfRateLimit(userPrincipal.getId());
        return PdfGeneratorUtil.generateInvoicePdf(invoice);
    }

    void enforcePdfRateLimit(Long userId) {
        long now = System.currentTimeMillis();
        pdfRequestWindows.asMap().compute(userId, (key, current) -> {
            if (current == null || now - current.windowStartedAtMillis() >= PDF_RATE_LIMIT_WINDOW_MS) {
                return new PdfRateWindow(1, now);
            }
            if (current.count() >= MAX_PDF_REQUESTS) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                        "PDF generation rate limit exceeded. Please try again later.");
            }
            return new PdfRateWindow(current.count() + 1, current.windowStartedAtMillis());
        });
    }

    private record PdfRateWindow(int count, long windowStartedAtMillis) { }

    private Invoice requireAccessibleInvoice(Long id, UserPrincipal userPrincipal) {
        Invoice invoice = invoiceRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Invoice not found"));
        if (!invoice.getProject().getClient().getAgency().getId().equals(userPrincipal.getAgencyId())) {
            throw new org.springframework.security.access.AccessDeniedException("You cannot access this invoice");
        }
        boolean isClient = userPrincipal.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_CLIENT"));
        if (isClient && (!invoice.getProject().getClient().getEmail().equalsIgnoreCase(userPrincipal.getEmail())
                || invoice.getStatus() == InvoiceStatus.DRAFT)) {
            throw new org.springframework.security.access.AccessDeniedException("You cannot access this invoice");
        }
        return invoice;
    }

    private TaxBreakdown calculateMultiStateGst(BigDecimal subtotal, Project project) {
        Client client = project.getClient();
        GstCalculator.TaxBreakdown tax = GstCalculator.calculate(subtotal, client.getAgency(), client);
        return new TaxBreakdown(tax.cgst(), tax.sgst(), tax.igst(), tax.totalAmount());
    }

    private static class TaxBreakdown {
        final BigDecimal cgst;
        final BigDecimal sgst;
        final BigDecimal igst;
        final BigDecimal totalAmount;

        TaxBreakdown(BigDecimal cgst, BigDecimal sgst, BigDecimal igst, BigDecimal totalAmount) {
            this.cgst = cgst;
            this.sgst = sgst;
            this.igst = igst;
            this.totalAmount = totalAmount;
        }
    }

    private InvoiceDto mapToDto(Invoice invoice) {
        List<InvoiceLineItemDto> items = invoice.getLineItems().stream()
                .map(item -> InvoiceLineItemDto.builder()
                        .id(item.getId())
                        .description(item.getDescription())
                        .quantity(item.getQuantity())
                        .unitPrice(item.getUnitPrice())
                        .amount(item.getAmount())
                        .build())
                .collect(Collectors.toList());

        return InvoiceDto.builder()
                .id(invoice.getId())
                .projectId(invoice.getProject().getId())
                .projectTitle(invoice.getProject().getTitle())
                .clientName(invoice.getProject().getClient().getCompanyName())
                .invoiceNumber(invoice.getInvoiceNumber())
                .subtotal(invoice.getSubtotal())
                .cgst(invoice.getCgst())
                .sgst(invoice.getSgst())
                .igst(invoice.getIgst())
                .totalAmount(invoice.getTotalAmount())
                .status(invoice.getStatus())
                .dueDate(invoice.getDueDate())
                .lineItems(items)
                .createdAt(invoice.getCreatedAt())
                .build();
    }
}
