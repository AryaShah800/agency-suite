package com.freelancesuite.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Optional;

/**
 * Typed client for the Gemini generateContent endpoint. The request and response
 * shapes are records, so the service layer never casts raw maps, and the call is
 * a plain blocking RestClient request with the timeouts from {@code HttpClientConfig}.
 */
@Component
public class GeminiClient {

    public static final String DEFAULT_API_URL =
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

    private final RestClient http;
    private final String apiKey;
    private final String apiUrl;

    public GeminiClient(RestClient.Builder builder,
                        @Value("${app.gemini.api-key:}") String apiKey,
                        @Value("${app.gemini.api-url:" + DEFAULT_API_URL + "}") String apiUrl) {
        this.http = builder.clone().build();
        this.apiKey = apiKey;
        this.apiUrl = apiUrl;
    }

    /** False when no key is set (or the demo placeholder is), so callers use their local fallback. */
    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank() && !"demo_key".equals(apiKey);
    }

    /**
     * Sends one generation request and returns the first candidate's text, if any.
     * Transport and HTTP errors propagate as {@link org.springframework.web.client.RestClientException}.
     */
    public Optional<String> generateJson(String systemPrompt, String userPrompt, int maxOutputTokens) {
        GenerateRequest request = new GenerateRequest(
                Content.of(systemPrompt),
                List.of(Content.of(userPrompt)),
                new GenerationConfig(0.2, "application/json", maxOutputTokens));

        GenerateResponse response = http.post()
                .uri(apiUrl)
                .header("x-goog-api-key", apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(GenerateResponse.class);

        return Optional.ofNullable(response)
                .map(GenerateResponse::candidates).filter(c -> !c.isEmpty()).map(c -> c.get(0).content())
                .map(Content::parts).filter(p -> !p.isEmpty()).map(p -> p.get(0).text())
                .filter(text -> !text.isBlank());
    }

    public record GenerateRequest(Content systemInstruction, List<Content> contents, GenerationConfig generationConfig) {}

    public record GenerationConfig(double temperature, String responseMimeType, int maxOutputTokens) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Content(List<Part> parts) {
        static Content of(String text) {
            return new Content(List.of(new Part(text)));
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Part(String text) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Candidate(Content content) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record GenerateResponse(List<Candidate> candidates) {}
}
