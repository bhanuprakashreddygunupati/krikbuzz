package com.krikbuzz.ai;

import static org.assertj.core.api.Assertions.assertThat;

import com.krikbuzz.match.Innings;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.ScriptedMatch;
import java.util.List;
import org.junit.jupiter.api.Test;

/** The innings close summary carries three highlights: total, top scorer, best bowler. */
class InningsSummaryTest {

    private final ScriptedMatch script = ScriptedMatch.chase();

    @Test
    void everySummaryHasExactlyThreeHighlights() {
        Match match = script.match();
        for (Innings innings : match.getInnings()) {
            List<String> highlights = InningsSummaryService.highlights(match, innings);

            assertThat(highlights).hasSize(3).doesNotHaveDuplicates();
        }
    }

    @Test
    void highlightsLeadWithTheTotalAndNameTheTopScorer() {
        Match match = script.match();
        Innings first = match.getInnings().get(0);
        List<String> highlights = InningsSummaryService.highlights(match, first);

        assertThat(highlights.getFirst()).isEqualTo(MatchFacts.total(match, first));
        assertThat(highlights.get(1)).isEqualTo(MatchFacts.topScorer(List.of(first)).orElseThrow());
    }
}
