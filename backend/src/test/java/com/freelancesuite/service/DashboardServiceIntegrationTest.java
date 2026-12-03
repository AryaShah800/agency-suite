package com.freelancesuite.service;

import com.freelancesuite.dto.DashboardSummaryDto;
import com.freelancesuite.dto.PageResponse;
import com.freelancesuite.dto.TaskDto;
import com.freelancesuite.entity.Agency;
import com.freelancesuite.entity.AppUser;
import com.freelancesuite.entity.Client;
import com.freelancesuite.entity.Invoice;
import com.freelancesuite.entity.Project;
import com.freelancesuite.entity.Task;
import com.freelancesuite.entity.enums.DealStage;
import com.freelancesuite.entity.enums.InvoiceStatus;
import com.freelancesuite.entity.enums.Role;
import com.freelancesuite.entity.enums.TaskStatus;
import com.freelancesuite.repository.AgencyRepository;
import com.freelancesuite.repository.AppUserRepository;
import com.freelancesuite.repository.ClientRepository;
import com.freelancesuite.repository.InvoiceRepository;
import com.freelancesuite.repository.ProjectRepository;
import com.freelancesuite.repository.TaskRepository;
import com.freelancesuite.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class DashboardServiceIntegrationTest {

    @Autowired private DashboardService dashboardService;
    @Autowired private TaskService taskService;
    @Autowired private InvoiceService invoiceService;
    @Autowired private AgencyRepository agencyRepo;
    @Autowired private AppUserRepository userRepo;
    @Autowired private ClientRepository clientRepo;
    @Autowired private ProjectRepository projectRepo;
    @Autowired private TaskRepository taskRepo;
    @Autowired private InvoiceRepository invoiceRepo;

    private Agency agency;
    private AppUser owner, staff;
    private Client acme;
    private Project acmeSite, otherProject;

    @BeforeEach
    void setup() {
        agency = agencyRepo.save(Agency.builder().name("Dashboard agency").build());
        Agency otherAgency = agencyRepo.save(Agency.builder().name("Other agency").build());
        owner = user(agency, Role.OWNER);
        staff = user(agency, Role.MEMBER);

        acme = clientRepo.save(Client.builder().agency(agency).companyName("Acme")
                .email("ops-" + UUID.randomUUID() + "@acme.test").dealStage(DealStage.WON).build());
        Client globex = clientRepo.save(Client.builder().agency(agency).companyName("Globex")
                .email("hi-" + UUID.randomUUID() + "@globex.test").dealStage(DealStage.LEAD).build());
        Client foreign = clientRepo.save(Client.builder().agency(otherAgency).companyName("Foreign")
                .email(acme.getEmail()).dealStage(DealStage.WON).build());

        acmeSite = project(acme, "Acme site", "4000");
        otherProject = project(globex, "Globex app", "6000");
        Project foreignProject = project(foreign, "Foreign work", "99999");

        task(acmeSite, staff, TaskStatus.DONE, true);
        task(acmeSite, staff, TaskStatus.REVIEW, true);
        task(acmeSite, owner, TaskStatus.TODO, false);   // hidden from the client
        task(otherProject, owner, TaskStatus.DONE, true);
        task(foreignProject, owner, TaskStatus.DONE, true);

        invoice(acmeSite, InvoiceStatus.PAID, "1180.00", LocalDateTime.now());
        invoice(acmeSite, InvoiceStatus.DRAFT, "500.00", LocalDateTime.now());
        invoice(otherProject, InvoiceStatus.SENT, "2360.00", LocalDateTime.now());
        invoice(otherProject, InvoiceStatus.PAID, "999.00", LocalDateTime.now().minusYears(2)); // outside 6 months
        invoice(foreignProject, InvoiceStatus.PAID, "50000.00", LocalDateTime.now());
    }

    @Test
    void ownerSeesAgencyWideTotalsAndNothingFromOtherTenants() {
        DashboardSummaryDto s = dashboardService.summaryFor(principal(owner, Role.OWNER, owner.getEmail()));

        assertEquals("AGENCY", s.scope());
        assertEquals(2, s.projectCount());
        assertEquals(4, s.taskCount());
        assertEquals(2, s.tasksDone());
        assertEquals(2L, s.clientCount());
        assertEquals(4L, s.invoiceCount());
        assertEquals(new BigDecimal("2179.00"), s.paidRevenue());
        assertEquals(new BigDecimal("10000.00"), s.totalBudget());
        assertEquals(1L, s.pipeline().get("WON"));
        assertEquals(1L, s.pipeline().get("LEAD"));
        assertEquals(0L, s.pipeline().get("LOST"));
        assertEquals(6, s.revenueByMonth().size());
        assertEquals(new BigDecimal("1180.00"), s.revenueByMonth().get(5).value(), "only this month's paid invoice");
        assertEquals(2, s.recentProjects().size());
        assertTrue(s.awaitingReview().isEmpty(), "the review queue is a client view");
    }

    @Test
    void clientSeesOnlyTheirVisibleWorkAndNoDrafts() {
        DashboardSummaryDto s = dashboardService.summaryFor(principal(owner, Role.CLIENT, acme.getEmail().toUpperCase()));

        assertEquals("CLIENT", s.scope());
        assertEquals(1, s.projectCount());
        assertEquals(2, s.taskCount(), "the internal task is excluded");
        assertEquals(1, s.tasksDone());
        assertEquals(1L, s.invoiceCount(), "drafts never reach clients");
        assertTrue(s.invoicesByStatus().stream().noneMatch(t -> t.status().equals("DRAFT")));
        assertEquals(new BigDecimal("1180.00"), s.paidRevenue());
        assertNull(s.pipeline());
        assertNull(s.clientCount());
        assertEquals(1, s.awaitingReview().size());
        assertEquals(acmeSite.getId(), s.awaitingReview().get(0).projectId());
        assertEquals(1, s.recentProjects().get(0).tasksDone());
        assertEquals(2, s.recentProjects().get(0).taskCount());
    }

    @Test
    void staffSeeTheirAssignmentsWithoutMoney() {
        DashboardSummaryDto s = dashboardService.summaryFor(principal(staff, Role.MEMBER, staff.getEmail()));

        assertEquals("MEMBER", s.scope());
        assertEquals(1, s.projectCount());
        assertEquals(2, s.taskCount());
        assertNull(s.totalBudget());
        assertNull(s.loggedValue());
        assertNull(s.paidRevenue());
        assertNull(s.invoicesByStatus());
        assertNull(s.recentProjects().get(0).budget());
    }

    @Test
    void adminGetsThePipelineOnly() {
        DashboardSummaryDto s = dashboardService.summaryFor(principal(owner, Role.ADMIN, owner.getEmail()));

        assertEquals(2L, s.clientCount());
        assertNotNull(s.pipeline());
        assertEquals(0, s.projectCount());
        assertNull(s.paidRevenue());
        assertTrue(s.recentProjects().isEmpty());
    }

    @Test
    void listsArePagedWithStableTotals() {
        UserPrincipal ownerView = principal(owner, Role.OWNER, owner.getEmail());
        PageResponse<TaskDto> first = taskService.getTasksForUser(ownerView, 0, 3);
        PageResponse<TaskDto> second = taskService.getTasksForUser(ownerView, 1, 3);

        assertEquals(4, first.totalElements());
        assertEquals(3, first.items().size());
        assertTrue(first.hasNext());
        assertEquals(1, second.items().size());
        assertFalse(second.hasNext());
        assertTrue(first.items().stream().noneMatch(t -> second.items().stream().anyMatch(o -> o.getId().equals(t.getId()))));

        // Client paging filters drafts in SQL, so totals match what the client can see.
        UserPrincipal clientView = principal(owner, Role.CLIENT, acme.getEmail());
        assertEquals(1, invoiceService.getInvoicesForUser(clientView, 0, 1).totalElements());
        assertEquals(PageResponse.MAX_SIZE, taskService.getTasksForUser(ownerView, 0, 10_000).size());
    }

    private AppUser user(Agency userAgency, Role role) {
        return userRepo.save(AppUser.builder().agency(userAgency).name(role.name())
                .email(UUID.randomUUID() + "@example.test").passwordHash("").role(role).build());
    }

    private Project project(Client client, String title, String budget) {
        return projectRepo.save(Project.builder().client(client).title(title).budget(new BigDecimal(budget))
                .deadline(LocalDate.now().plusMonths(1)).build());
    }

    private void task(Project project, AppUser assignee, TaskStatus status, boolean clientVisible) {
        taskRepo.save(Task.builder().project(project).assignedTo(assignee).title(status + " task")
                .status(status).isClientVisible(clientVisible).build());
    }

    private void invoice(Project project, InvoiceStatus status, String total, LocalDateTime createdAt) {
        BigDecimal amount = new BigDecimal(total);
        invoiceRepo.save(Invoice.builder().project(project).invoiceNumber("INV-" + UUID.randomUUID())
                .subtotal(amount).totalAmount(amount).status(status).dueDate(LocalDate.now().plusDays(14))
                .createdAt(createdAt).build());
    }

    private UserPrincipal principal(AppUser user, Role role, String email) {
        return new UserPrincipal(user.getId(), user.getName(), email, "", agency.getId(), role, List.of());
    }
}
