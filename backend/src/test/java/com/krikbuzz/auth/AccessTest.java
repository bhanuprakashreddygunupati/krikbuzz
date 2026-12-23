package com.krikbuzz.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.krikbuzz.IntegrationTest;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;

class AccessTest extends IntegrationTest {

    @Test
    @DisplayName("a fan who calls the simulate endpoint gets 403")
    void fansCannotBowl() {
        ResponseEntity<JsonNode> response = post(matchPath + "/simulate", signUp(), Map.of("outcome", "SIX"));

        assertThat(response.getStatusCode().value()).isEqualTo(403);
        assertThat(response.getBody().get("error").asText()).isEqualTo("ADMIN_ONLY");
        assertThat(get(matchPath + "/balls?since=0", null).getBody().get("balls")).isEmpty();
        assertThat(post(matchPath + "/simulate", null, Map.of()).getStatusCode().value()).isEqualTo(401);
    }

    @Test
    void adminsCanBowl() {
        String admin = logInAsAdmin();

        assertThat(post(matchPath + "/simulate", admin, null).getBody().get("balls")).hasSize(1);
        JsonNode sixes = post(matchPath + "/simulate", admin, Map.of("outcome", "SIX", "count", 3)).getBody();

        assertThat(sixes.get("balls")).hasSize(3).allSatisfy(ball -> assertThat(ball.get("runs").asInt()).isEqualTo(6));
        assertThat(post(matchPath + "/simulate", admin, Map.of("count", 121)).getStatusCode().value()).isEqualTo(400);
        assertThat(post(matchPath + "/simulate", admin, Map.of("outcome", "SEVEN")).getStatusCode().value())
                .isEqualTo(400);
    }

    @Test
    @DisplayName("nobody can sign up as an admin")
    void signUpAlwaysCreatesAFan() {
        String email = UUID.randomUUID() + "@test.local";
        ResponseEntity<JsonNode> created = post("/api/auth/signup", null, Map.of("name", "Mallory",
                "email", email, "password", "long enough", "role", "ADMIN",
                "dialCode", "+91", "mobile", "9876543210", "country", "IN"));
        JsonNode delivery = created.getBody().get("delivery");
        String token = post("/api/auth/verify", null, Map.of("email", email,
                "emailCode", delivery.get("emailCode").asText(),
                "mobileCode", delivery.get("mobileCode").asText())).getBody().get("token").asText();

        assertThat(created.getBody().at("/user/role").asText()).isEqualTo("FAN");
        assertThat(post(matchPath + "/simulate", token, null).getStatusCode().value()).isEqualTo(403);
    }

    @Test
    void sameAddressCannotSignUpTwice() {
        String email = UUID.randomUUID() + "@test.local";
        Map<String, String> account = new java.util.HashMap<>(Map.of("name", "Ravi", "email", email,
                "password", "long enough", "dialCode", "+91", "mobile", "9876543210", "country", "IN"));
        assertThat(post("/api/auth/signup", null, account).getStatusCode().value()).isEqualTo(201);

        account.put("email", email.toUpperCase());
        ResponseEntity<JsonNode> again = post("/api/auth/signup", null, account);

        assertThat(again.getStatusCode().value()).isEqualTo(409);
        assertThat(again.getBody().get("error").asText()).isEqualTo("EMAIL_TAKEN");
    }

    @Test
    void invalidAccountsAreExplainedPerField() {
        JsonNode body = post("/api/auth/signup", null, Map.of("name", " ", "email", "nope", "password", "short"))
                .getBody();
        assertThat(body.get("fields").properties()).extracting(Map.Entry::getKey)
                .containsExactlyInAnyOrder("name", "email", "password", "dialCode", "mobile", "country");
    }

    @Test
    void wrongPasswordsAreRefusedAndThenSlowedDown() {
        String email = UUID.randomUUID() + "@test.local";
        signUp(email);
        Map<String, String> wrong = Map.of("email", email, "password", "guess");
        for (int i = 0; i < 10; i++) {
            assertThat(post("/api/auth/login", null, wrong).getStatusCode().value()).isEqualTo(401);
        }
        assertThat(post("/api/auth/login", null, wrong).getStatusCode().value()).isEqualTo(429);
    }

    @Test
    void tamperedTokensCountAsSignedOut() {
        String token = signUp();
        String forged = token.substring(0, token.length() - 3) + (token.endsWith("abc") ? "xyz" : "abc");
        assertThat(get(matchPath + "/predictions/me", forged).getStatusCode().value()).isEqualTo(401);
        assertThat(get(matchPath + "/predictions/me", token).getStatusCode().value()).isEqualTo(200);
    }

    @Test
    void watchingNeedsNoAccount() {
        assertThat(get("/api/health", null).getBody().get("status").asText()).isEqualTo("ok");
        assertThat(get("/api/health/details", null).getBody().get("mongo").asText()).isEqualTo("UP");
        assertThat(get("/api/matches", null).getBody().get("matches")).isNotEmpty();
        assertThat(get(matchPath, null).getBody().get("lastSeq").asLong()).isZero();
        assertThat(get("/api/matches/unknown/balls", null).getStatusCode().value()).isEqualTo(404);
        assertThat(get(matchPath + "/balls?since=x", null).getStatusCode().value()).isEqualTo(400);
        assertThat(get("/api/nothing-here", null).getStatusCode().value()).isEqualTo(404);
    }
}
