package com.krikbuzz;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;

/** The landing feed powers the sample-design home page: hero copy, counters, match cards. */
class HomeFeedTest extends IntegrationTest {

    private JsonNode feed() {
        ResponseEntity<JsonNode> response = http.getForEntity("/api/home", JsonNode.class);
        assertThat(response.getStatusCode().is2xxSuccessful()).isTrue();
        return response.getBody();
    }

    private int stat(JsonNode feed, String label) {
        for (JsonNode stat : feed.get("stats")) {
            if (label.equals(stat.get("label").asText())) {
                return stat.get("value").asInt();
            }
        }
        throw new AssertionError("no stat called " + label);
    }

    @Test
    void heroPitchesTheMatch() {
        JsonNode feed = feed();
        JsonNode hero = feed.get("hero");
        assertThat(hero.get("heading").asText()).isEqualTo("Krikbuzz Live");
        assertThat(hero.get("sub").asText()).isNotBlank();
        assertThat(hero.get("body").asText()).isNotBlank();
        assertThat(hero.get("primaryCta").get("href").asText()).startsWith("/matches/");
        assertThat(hero.get("secondaryCta").get("href").asText()).endsWith("/fans");
    }

    @Test
    void cardsListEveryMatch() {
        JsonNode cards = feed().get("matches");
        assertThat(cards).hasSizeGreaterThanOrEqualTo(1);
        assertThat(cards.findValues("id")).anyMatch(id -> matchId.equals(id.asText()));
    }

    @Test
    void countersGrowWithFans() {
        int fansBefore = stat(feed(), "Fans");
        signUp();
        assertThat(stat(feed(), "Fans")).isEqualTo(fansBefore + 1);
    }

    @Test
    void countersCountMatches() {
        assertThat(stat(feed(), "Matches")).isGreaterThanOrEqualTo(1);
    }
}
