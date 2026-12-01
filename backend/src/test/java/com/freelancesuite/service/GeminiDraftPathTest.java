package com.freelancesuite.service;

import com.freelancesuite.client.GeminiClient;
import com.freelancesuite.dto.AiContractRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/** Covers the provider path end to end over HTTP: request shape, parsing, validation and fallback. */
class GeminiDraftPathTest {

    private static final String URL = "https://gemini.test/v1beta/models/m:generateContent";

    private MockRestServiceServer geminiApi;
    private AIService service;

    @BeforeEach
    void setUp() {
        RestClient.Builder http = RestClient.builder();
        geminiApi = MockRestServiceServer.bindTo(http).build();
        service = new AIService(new GeminiClient(http, "test-key", URL), new ObjectMapper());
    }

    @Test
    void validGeneratedDraftIsReturnedAsContractV2() {
        geminiApi.expect(requestTo(URL))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("x-goog-api-key", "test-key"))
                .andExpect(jsonPath("$.generationConfig.responseMimeType").value("application/json"))
                .andExpect(jsonPath("$.contents[0].parts[0].text").value(org.hamcrest.Matchers.containsString("Synthetic Client")))
                .andRespond(withSuccess(geminiReply(validDraft()), MediaType.APPLICATION_JSON));

        var result = service.generateProposalContract(request(), 501L);

        geminiApi.verify();
        assertEquals("contract_v2", result.getPromptVersion());
        assertEquals("Services Agreement Draft for Synthetic Client", result.getTitle());
        assertNotNull(result.getGeneratedAt());
    }

    @Test
    void providerErrorFallsBackToLabelledLocalTemplate() {
        geminiApi.expect(requestTo(URL)).andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

        var result = service.generateProposalContract(request(), 502L);

        geminiApi.verify();
        assertEquals("template_v2", result.getPromptVersion());
        assertTrue(result.getReviewNotes().contains("Local template; not an AI-generated result."));
    }

    @Test
    void draftThatChangesSuppliedBudgetIsRejected() {
        String tampered = validDraft().replace("INR 25000", "INR 99999");
        geminiApi.expect(requestTo(URL)).andRespond(withSuccess(geminiReply(tampered), MediaType.APPLICATION_JSON));

        var result = service.generateProposalContract(request(), 503L);

        assertEquals("template_v2", result.getPromptVersion(), "A draft that alters supplied facts must not be returned");
    }

    private static AiContractRequest request() {
        var request = new AiContractRequest();
        request.setClientName("Synthetic Client");
        request.setProjectScope("Deliver a specified implementation and its technical documentation.");
        request.setBudgetGuidance("INR 25000");
        return request;
    }

    /** Builds a draft from the local template so it passes the same validator a real reply must pass. */
    private String validDraft() {
        var template = new AIService(new GeminiClient(RestClient.builder(), "", URL), new ObjectMapper())
                .generateProposalContract(request(), 999L);
        template.setTitle("Services Agreement Draft for Synthetic Client");
        template.setPromptVersion(null);
        template.setGeneratedAt(null);
        return new ObjectMapper().writeValueAsString(template);
    }

    private static String geminiReply(String draftJson) {
        String escaped = new ObjectMapper().writeValueAsString(draftJson);
        return "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":" + escaped + "}],\"role\":\"model\"},\"finishReason\":\"STOP\"}],\"usageMetadata\":{}}";
    }
}
