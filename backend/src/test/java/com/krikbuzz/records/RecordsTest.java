package com.krikbuzz.records;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.fasterxml.jackson.databind.JsonNode;
import com.krikbuzz.IntegrationTest;
import com.krikbuzz.simulator.Outcome;
import java.time.Duration;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;

class RecordsTest extends IntegrationTest {

    /** Plays the game out: ten wickets in each innings ends the match on the spot. */
    private void finishTheMatch() {
        bowl(Outcome.WICKET, 10);
        bowl(Outcome.WICKET, 10);
        await().atMost(Duration.ofSeconds(10)).until(() ->
                get(matchPath + "/records", null).getBody().get("records").size() == 1);
    }

    private JsonNode firstRecord() {
        return get(matchPath + "/records", null).getBody().get("records").get(0);
    }

    @Test
    @DisplayName("a finished game is written into the books by itself")
    void finishedGameIsRecorded() {
        assertThat(get(matchPath + "/records", null).getBody().get("records")).isEmpty();

        finishTheMatch();

        JsonNode summary = firstRecord();
        assertThat(summary.get("result").asText()).isNotBlank();
        assertThat(summary.get("manOfTheMatch").asText()).isNotBlank();
        assertThat(summary.get("manOfTheSeries").asText()).isNotBlank();
        assertThat(summary.get("teams")).hasSize(2);
        assertThat(summary.get("teams").get(0).get("runs").isNull()).isFalse();
        assertThat(summary.get("pitch").asText()).isNotBlank();
        assertThat(summary.get("weather").asText()).isNotBlank();
    }

    @Test
    @DisplayName("the full record reads like a scorecard, with the whole commentary")
    void fullRecordHoldsEverything() {
        finishTheMatch();
        String id = firstRecord().get("id").asText();

        JsonNode record = get(matchPath + "/records/" + id, null).getBody();

        assertThat(record.get("innings")).hasSize(2);
        for (JsonNode innings : record.get("innings")) {
            assertThat(innings.get("batting")).isNotEmpty();
            assertThat(innings.get("bowling")).isNotEmpty();
            assertThat(innings.get("overs").asText()).isNotBlank();
        }
        assertThat(record.get("commentary")).isNotEmpty();
        assertThat(record.get("matchups").isArray()).isTrue();
        assertThat(record.get("manOfTheMatch").asText()).isNotBlank();
    }

    @Test
    @DisplayName("the analysis names the conditions and the batter-bowler duels")
    void analysisNamesConditionsAndDuels() {
        finishTheMatch();
        String id = firstRecord().get("id").asText();

        JsonNode analysis = get(matchPath + "/records/" + id + "/analysis", null).getBody();

        assertThat(analysis.get("pitch").asText()).isNotBlank();
        assertThat(analysis.get("weather").asText()).isNotBlank();
        assertThat(analysis.get("insights")).isNotEmpty();
        assertThat(analysis.get("matchups").isArray()).isTrue();
    }

    @Test
    @DisplayName("the record answers plain questions, and an empty question is refused")
    void recordAnswersQuestions() {
        finishTheMatch();
        String id = firstRecord().get("id").asText();

        JsonNode answer = get(matchPath + "/records/" + id + "/ask?q=who is the man of the match", null).getBody();
        assertThat(answer.get("answer").asText()).isNotBlank();
        assertThat(answer.get("source").asText()).isEqualTo("RECORD");
        assertThat(answer.get("facts")).isNotEmpty();

        // An empty question mark and all: the parameter is present but blank.
        ResponseEntity<JsonNode> empty = get(matchPath + "/records/" + id + "/ask?q=", null);
        assertThat(empty.getStatusCode().value()).isEqualTo(400);
        assertThat(empty.getBody().get("error").asText()).isEqualTo("QUESTION_EMPTY");
    }

    @Test
    @DisplayName("an unknown record, or one asked for under another match, is a 404")
    void unknownRecordIs404() {
        ResponseEntity<JsonNode> missing = get(matchPath + "/records/no-such-record", null);
        assertThat(missing.getStatusCode().value()).isEqualTo(404);
        assertThat(missing.getBody().get("error").asText()).isEqualTo("RECORD_NOT_FOUND");

        ResponseEntity<JsonNode> wrongMatch = get("/api/matches/elsewhere/records/no-such-record", null);
        assertThat(wrongMatch.getStatusCode().value()).isEqualTo(404);
    }

    @Test
    @DisplayName("the demo arena opens with three completed chapters already in the books")
    void demoChaptersAreSeeded() {
        JsonNode list = get("/api/matches/demo/records", null).getBody().get("records");

        assertThat(list.size()).isGreaterThanOrEqualTo(3);
        String id = null;
        for (JsonNode summary : list) {
            assertThat(summary.get("title").asText()).isEqualTo("India vs Australia");
            if (id == null) {
                id = summary.get("id").asText();
            }
        }
        JsonNode record = get("/api/matches/demo/records/" + id, null).getBody();
        assertThat(record.get("commentary").size()).isGreaterThanOrEqualTo(10);
        assertThat(record.get("innings")).hasSize(2);
    }
}
