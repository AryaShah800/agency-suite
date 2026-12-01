package com.freelancesuite;

import org.springframework.boot.restclient.RestClientCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/** Disables outbound HTTP in tests so integrations cannot reach real services. */
@Configuration(proxyBeanMethods = false)
@Profile("test")
public class TestHttpClientConfiguration {
    @Bean
    RestClientCustomizer blockOutboundHttp() {
        return builder -> builder.requestFactory((uri, method) -> {
            throw new IllegalStateException("Outbound HTTP is disabled in tests: " + method + " " + uri.getHost());
        });
    }
}
