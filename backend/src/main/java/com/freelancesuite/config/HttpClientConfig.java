package com.freelancesuite.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.restclient.RestClientCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;

import java.net.http.HttpClient;
import java.time.Duration;

/**
 * Bounds every outbound call made through the shared RestClient.Builder (Gemini,
 * Razorpay), so a slow provider cannot hold a request thread indefinitely.
 */
@Configuration(proxyBeanMethods = false)
public class HttpClientConfig {

    @Bean
    RestClientCustomizer outboundTimeouts(
            @Value("${app.http.connect-timeout:5s}") Duration connectTimeout,
            @Value("${app.http.read-timeout:25s}") Duration readTimeout) {
        return builder -> {
            HttpClient client = HttpClient.newBuilder().connectTimeout(connectTimeout).build();
            JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(client);
            factory.setReadTimeout(readTimeout);
            builder.requestFactory(factory);
        };
    }
}
