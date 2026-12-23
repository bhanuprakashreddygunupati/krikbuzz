package com.krikbuzz.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.krikbuzz.IntegrationTest;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;

class VerificationTest extends IntegrationTest {

    private static final Map<String, String> AUSTRALIAN = Map.of("name", "Asha", "password", "correct horse",
            "dialCode", "+61", "mobile", "412345678", "country", "AU");

    @Test
    @DisplayName("a new fan gets messages, not a token, until both codes come back")
    void signUpWaitsForBothCodes() {
        String email = uniqueEmail();
        ResponseEntity<JsonNode> created = signUpFor(email, AUSTRALIAN);

        assertThat(created.getStatusCode().value()).isEqualTo(201);
        assertThat(created.getBody().get("status").asText()).isEqualTo("PENDING_VERIFICATION");
        assertThat(created.getBody().path("token").asText(null)).isNull();
        assertThat(created.getBody().at("/sentTo/email").asText()).isEqualTo(email);
        assertThat(created.getBody().at("/sentTo/mobile").asText()).isEqualTo("+61 412345678");
        JsonNode delivery = created.getBody().get("delivery");
        assertThat(delivery.get("emailCode").asText()).hasSize(6);
        assertThat(delivery.get("mobileCode").asText()).hasSize(6);

        JsonNode opened = post("/api/auth/verify", null, codes(email, delivery)).getBody();
        assertThat(opened.get("status").asText()).isEqualTo("SIGNED_IN");
        assertThat(opened.get("token").asText()).isNotBlank();
        assertThat(get(matchPath + "/predictions/me", opened.get("token").asText()).getStatusCode().value())
                .isEqualTo(200);
    }

    @Test
    @DisplayName("signing in before verifying points back at the codes instead of a session")
    void logInBeforeVerifyingStaysPending() {
        String email = uniqueEmail();
        signUpFor(email, AUSTRALIAN);

        JsonNode outcome = post("/api/auth/login", null, Map.of("email", email, "password", "correct horse")).getBody();

        assertThat(outcome.get("status").asText()).isEqualTo("PENDING_VERIFICATION");
        assertThat(outcome.path("token").asText(null)).isNull();
        assertThat(outcome.get("delivery").get("emailCode").asText()).hasSize(6);
    }

    @Test
    @DisplayName("one wrong code refuses the pair, and the country of the number lands on the account")
    void wrongCodesAreRefused() {
        String email = uniqueEmail();
        JsonNode delivery = signUpFor(email, AUSTRALIAN).getBody().get("delivery");

        Map<String, String> wrong = codes(email, delivery);
        wrong.put("emailCode", "000000");
        ResponseEntity<JsonNode> attempt = post("/api/auth/verify", null, wrong);
        assertThat(attempt.getStatusCode().value()).isEqualTo(400);
        assertThat(attempt.getBody().get("error").asText()).isEqualTo("INVALID_CODE");

        JsonNode opened = post("/api/auth/verify", null, codes(email, delivery)).getBody();
        assertThat(opened.at("/user/country").asText()).isEqualTo("AU");
    }

    @Test
    @DisplayName("the link in each message proves that one channel")
    void linksVerifyOneChannelEach() {
        String email = uniqueEmail();
        JsonNode delivery = signUpFor(email, AUSTRALIAN).getBody().get("delivery");

        ResponseEntity<JsonNode> first = get(delivery.get("emailLink").asText(), null);
        assertThat(first.getStatusCode().value()).isEqualTo(200);
        assertThat(post("/api/auth/login", null, Map.of("email", email, "password", "correct horse"))
                .getBody().get("status").asText()).isEqualTo("PENDING_VERIFICATION");

        get(delivery.get("mobileLink").asText(), null);
        JsonNode outcome = post("/api/auth/login", null, Map.of("email", email, "password", "correct horse")).getBody();
        assertThat(outcome.get("status").asText()).isEqualTo("SIGNED_IN");
    }

    @Test
    @DisplayName("asking again sends fresh codes that still open the account")
    void resendSendsFreshCodes() {
        String email = uniqueEmail();
        signUpFor(email, AUSTRALIAN);

        JsonNode fresh = post("/api/auth/resend", null, Map.of("email", email)).getBody();
        assertThat(fresh.get("status").asText()).isEqualTo("PENDING_VERIFICATION");

        JsonNode opened = post("/api/auth/verify", null, codes(email, fresh.get("delivery"))).getBody();
        assertThat(opened.get("status").asText()).isEqualTo("SIGNED_IN");
    }

    @Test
    @DisplayName("a country code that does not belong to the country is refused")
    void mismatchedCountryIsRefused() {
        Map<String, String> account = new HashMap<>(AUSTRALIAN);
        account.put("email", uniqueEmail());
        account.put("dialCode", "+91");
        ResponseEntity<JsonNode> response = post("/api/auth/signup", null, account);

        assertThat(response.getStatusCode().value()).isEqualTo(400);
        assertThat(response.getBody().get("error").asText()).isEqualTo("COUNTRY_MISMATCH");
    }

    private ResponseEntity<JsonNode> signUpFor(String email, Map<String, String> fields) {
        Map<String, String> account = new HashMap<>(fields);
        account.put("email", email);
        return post("/api/auth/signup", null, account);
    }

    private static Map<String, String> codes(String email, JsonNode delivery) {
        return new HashMap<>(Map.of("email", email, "emailCode", delivery.get("emailCode").asText(),
                "mobileCode", delivery.get("mobileCode").asText()));
    }

    private static String uniqueEmail() {
        return UUID.randomUUID() + "@test.local";
    }
}
