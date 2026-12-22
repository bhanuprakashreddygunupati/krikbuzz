package com.krikbuzz.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.krikbuzz.IntegrationTest;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** The built website, served by the backend. */
class SiteTest extends IntegrationTest {

    private static final String PAGE = "<!doctype html><title>Krikbuzz Live</title>";

    @TempDir
    static Path site;

    @DynamicPropertySource
    static void location(DynamicPropertyRegistry registry) throws IOException {
        Files.writeString(site.resolve("index.html"), PAGE);
        Files.writeString(site.resolve("ball.svg"), "<svg/>");
        Files.createDirectories(site.resolve("assets"));
        Files.writeString(site.resolve("assets/index-abc123.js"), "start()");
        registry.add("spring.web.resources.static-locations", () -> site.toUri().toString());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/", "/matches/demo", "/matches/demo/scorecard", "/matches/demo/ask"})
    void everyPageAddressOpensTheWebsite(String address) {
        ResponseEntity<String> response = http.getForEntity(address, String.class);

        assertThat(response.getStatusCode().value()).isEqualTo(200);
        assertThat(response.getBody()).isEqualTo(PAGE);
        assertThat(response.getHeaders().getContentType().toString()).startsWith("text/html");
        // A new version has to show up on the next visit.
        assertThat(response.getHeaders().getCacheControl()).contains("no-cache");
    }

    @Test
    void filesWithAHashInTheirNameAreKeptForAYear() {
        ResponseEntity<String> response = http.getForEntity("/assets/index-abc123.js", String.class);

        assertThat(response.getBody()).isEqualTo("start()");
        assertThat(response.getHeaders().getCacheControl()).contains("max-age=31536000", "immutable");
    }

    @Test
    void otherFilesAreServedToo() {
        assertThat(http.getForEntity("/ball.svg", String.class).getBody()).isEqualTo("<svg/>");
    }

    @Test
    void anUnknownApiAddressIsAnErrorAndNotTheWebsite() {
        ResponseEntity<String> response = http.getForEntity("/api/nothing-here", String.class);

        assertThat(response.getStatusCode().value()).isEqualTo(404);
        assertThat(response.getBody()).contains("\"status\":404").doesNotContain("doctype");
    }
}
