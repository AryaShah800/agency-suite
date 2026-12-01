package com.freelancesuite.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * Typed client for the three Razorpay REST calls the app makes. Path variables are
 * URI-template encoded, so a client-supplied order or payment id cannot change the
 * request path. Amounts stay {@link BigDecimal} so the caller can reject fractional
 * paise instead of failing inside JSON binding.
 */
@Component
public class RazorpayClient {

    public static final String BASE_URL = "https://api.razorpay.com/v1";

    private final RestClient http;

    public RazorpayClient(RestClient.Builder builder,
                          @Value("${app.razorpay.key-id:}") String keyId,
                          @Value("${app.razorpay.key-secret:}") String keySecret) {
        RestClient.Builder configured = builder.clone().baseUrl(BASE_URL);
        if (keyId != null && !keyId.isBlank() && keySecret != null && !keySecret.isBlank()) {
            configured.defaultHeaders(headers -> headers.setBasicAuth(keyId, keySecret, StandardCharsets.UTF_8));
        }
        this.http = configured.build();
    }

    public Order createOrder(long amountInPaise, String currency, String receipt, Map<String, String> notes) {
        return http.post()
                .uri("/orders")
                .contentType(MediaType.APPLICATION_JSON)
                .body(new CreateOrderRequest(amountInPaise, currency, receipt, notes))
                .retrieve()
                .body(Order.class);
    }

    public Order fetchOrder(String orderId) {
        return http.get().uri("/orders/{id}", orderId).retrieve().body(Order.class);
    }

    public Payment fetchPayment(String paymentId) {
        return http.get().uri("/payments/{id}", paymentId).retrieve().body(Payment.class);
    }

    public record CreateOrderRequest(long amount, String currency, String receipt, Map<String, String> notes) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Order(String id, BigDecimal amount, String currency, Map<String, String> notes) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Payment(String id, @JsonProperty("order_id") String orderId, String status,
                          BigDecimal amount, String currency) {}
}
