package com.krikbuzz.records;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.krikbuzz.common.ApiException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** The record's own assistant, tested without a database. */
class RecordServiceTest {

    private static final String MATCH = "demo";
    private static final String ID = "demo:test-chapter";
    private static final String GREEN_TOP = "Green top — seam and swing for the quicks up front";
    private static final String OVERCAST = "Overcast, 21°C — heavy air, seamers like it";

    private RecordService service;

    @BeforeEach
    void setUp() {
        MatchRecordRepository records = mock(MatchRecordRepository.class);
        when(records.findById(ID)).thenReturn(Optional.of(record()));
        when(records.findByMatchIdOrderByEndedAtDesc(MATCH)).thenReturn(List.of(record()));
        when(records.findById("missing")).thenReturn(Optional.empty());
        service = new RecordService(records);
    }

    private static MatchRecord.InningsCard card(int number, String battingId, String battingTeam, String bowlingId,
            String bowlingTeam, int runs, int wickets, List<MatchRecord.BattingRow> batting,
            List<MatchRecord.BowlingRow> bowling) {
        return new MatchRecord.InningsCard(number, battingId, battingTeam, bowlingId, bowlingTeam, runs, wickets,
                "20", batting, bowling);
    }

    private static MatchRecord record() {
        List<MatchRecord.InningsCard> cards = List.of(
                card(1, "ind", "India", "aus", "Australia", 180, 6,
                        List.of(new MatchRecord.BattingRow("ind-1", "R Sharma", "c Keeper b Quick", 90, 55, 8, 4, true),
                                new MatchRecord.BattingRow("ind-5", "R Pant", "not out", 40, 30, 3, 2, false)),
                        List.of(new MatchRecord.BowlingRow("aus-11", "J Hazlewood", "4.0", 0, 28, 3, 7.0))),
                card(2, "aus", "Australia", "ind", "India", 170, 9,
                        List.of(new MatchRecord.BattingRow("aus-1", "T Head", "b Bumrah", 60, 40, 6, 2, true)),
                        List.of(new MatchRecord.BowlingRow("ind-11", "J Bumrah", "4.0", 1, 25, 4, 6.25))));
        List<MatchRecord.CommentaryLine> story = List.of(
                new MatchRecord.CommentaryLine(1, 5, 2, "R Sharma launches it over long-on for six."),
                new MatchRecord.CommentaryLine(2, 19, 5, "That is that — India win by 10 runs."));
        List<MatchRecord.Matchup> duels = List.of(
                new MatchRecord.Matchup("ind-1", "R Sharma", "aus-11", "J Hazlewood", 10, 8, 1, 0, 1),
                new MatchRecord.Matchup("aus-1", "T Head", "ind-11", "J Bumrah", 9, 7, 1, 0, 1));
        return new MatchRecord(ID, MATCH, 0, "India vs Australia", "T20", "Krikbuzz Arena",
                Instant.parse("2026-12-21T14:35:00Z"), "India won by 10 runs", "India won the toss and chose to bat",
                List.of(new MatchRecord.TeamRef("ind", "India", "IND"),
                        new MatchRecord.TeamRef("aus", "Australia", "AUS")),
                cards, "R Sharma", "R Sharma", GREEN_TOP, OVERCAST, story, duels);
    }

    @Test
    @DisplayName("the list carries one line per game, newest first, with both scores")
    void listCarriesSummaries() {
        List<RecordService.Summary> list = service.list(MATCH);

        assertThat(list).hasSize(1);
        RecordService.Summary summary = list.getFirst();
        assertThat(summary.id()).isEqualTo(ID);
        assertThat(summary.teams()).hasSize(2);
        assertThat(summary.teams().get(0).runs()).isEqualTo(180);
        assertThat(summary.manOfTheMatch()).isEqualTo("R Sharma");
    }

    @Test
    @DisplayName("a missing record is a 404, and so is a record of another match")
    void missingRecordIsNotFound() {
        assertThatThrownBy(() -> service.full(MATCH, "missing"))
                .isInstanceOf(ApiException.class)
                .extracting(failure -> ((ApiException) failure).code())
                .isEqualTo("RECORD_NOT_FOUND");
        assertThatThrownBy(() -> service.full("another-match", ID)).isInstanceOf(ApiException.class);
    }

    @Test
    @DisplayName("the analysis reads the conditions and the duels")
    void analysisReadsTheGame() {
        RecordService.Analysis analysis = service.analysis(MATCH, ID);

        assertThat(analysis.pitch()).isEqualTo(GREEN_TOP);
        assertThat(analysis.weather()).isEqualTo(OVERCAST);
        assertThat(analysis.matchups()).hasSize(2);
        assertThat(analysis.insights()).anyMatch(line -> line.contains("Hazlewood"));
        assertThat(analysis.insights()).anyMatch(line -> line.contains("green top"));
    }

    @ParameterizedTest(name = "\"{0}\" is answered from the record")
    @CsvSource({
        "who is the man of the match?,The player of the match was R Sharma",
        "who is the man of the series?,The player of the series was R Sharma",
        "who made the highest score?,R Sharma 90 (55)",
        "who took the most wickets?,J Hazlewood 3/28",
        "who won?,India won by 10 runs",
        "what was the pitch like?,green top",
        "how was the weather?,Overcast",
        "commentary for over 5,launches it over long-on",
        "who gave Head trouble?,J Bumrah",
        "who had trouble on this pitch?,was dismissed",
    })
    void questionsAreAnsweredFromTheRecord(String question, String expected) {
        RecordService.Answer answer = service.ask(MATCH, ID, question);

        assertThat(answer.answer()).contains(expected);
        assertThat(answer.source()).isEqualTo("RECORD");
        assertThat(answer.facts()).isNotEmpty();
    }

    @Test
    @DisplayName("a question naming a batter is answered about that batter")
    void troubleQuestionsCanNameTheBatter() {
        RecordService.Answer answer = service.ask(MATCH, ID, "what trouble did Sharma face?");

        assertThat(answer.answer()).contains("R Sharma").contains("J Hazlewood");
    }

    @Test
    @DisplayName("an open question gets the sweep of the record")
    void openQuestionsGetTheSweep() {
        RecordService.Answer answer = service.ask(MATCH, ID, "tell me about this game");

        assertThat(answer.answer()).contains("India won by 10 runs").contains("R Sharma");
    }

    @Test
    @DisplayName("the conditions rotate by cycle and every pitch has its knowledge")
    void conditionsRotateAndKnowTheirPitches() {
        assertThat(Conditions.forCycle(0).pitch()).isEqualTo(Conditions.forCycle(4).pitch());
        assertThat(Conditions.forCycle(0).weather()).isEqualTo(Conditions.forCycle(4).weather());
        for (int cycle = 0; cycle < 4; cycle++) {
            Conditions.Condition condition = Conditions.forCycle(cycle);
            assertThat(condition.pitch()).isNotBlank();
            assertThat(condition.weather()).isNotBlank();
            assertThat(Conditions.pitchKnowledge(condition.pitch())).isNotBlank();
        }
        assertThat(Conditions.pitchKnowledge(null)).contains("never written down");
    }
}
