package com.krikbuzz.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.krikbuzz.ai.MatchFacts.Findings;
import com.krikbuzz.ball.BallRepository;
import com.krikbuzz.match.DemoMatch;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.MatchEngine;
import com.krikbuzz.match.ScriptedMatch;
import com.krikbuzz.match.Toss;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** What fans get without a language model, and what the model gets to work with. */
class MatchFactsTest {

    private final ScriptedMatch script = ScriptedMatch.chase();
    private final BallRepository balls = mock(BallRepository.class);
    private final MatchFacts facts = new MatchFacts(balls);
    private final QuestionReader reader = new QuestionReader();

    @BeforeEach
    void storeBalls() {
        when(balls.findByMatchIdAndCycleOrderBySeqAsc(anyString(), anyInt())).thenReturn(script.balls());
    }

    private Findings ask(String question, Match match) {
        return facts.find(reader.read(question, match), match);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            What is the score?                      | India are 11/1 after 1.2 overs, at 8.25 an over
            What did Australia make?                | Australia were all out for 15 in 2.3 overs, at 6.00 an over
            what was the score after 1 over         | India were 9/1 after 1 over
            How many runs do India need?            | India need 5 runs from 112 balls
            What's the target?                      | India need 5 runs from 112 balls
            Who's batting now?                      | V Kohli is on strike with 3 off 3 balls
            How many has Kohli scored?              | V Kohli has 3 off 3 balls with 0 fours and 0 sixes, a strike rate of 100.00, and is not out
            how is virat doing                      | V Kohli has 3 off 3 balls with 0 fours and 0 sixes, a strike rate of 100.00, and is not out
            kholi                                   | V Kohli has 3 off 3 balls with 0 fours and 0 sixes, a strike rate of 100.00, and is not out
            How did Head get out?                   | T Head has 14 off 5 balls with 2 fours and 1 six, a strike rate of 280.00, and is out: c Pant b Bumrah
            Bumrah's figures?                       | J Bumrah has bowled 1.3 overs for 15 runs and 4 wickets, an economy of 10.00
            Who is the top scorer?                  | T Head is the top scorer with 14 off 5 balls, including 2 fours and 1 six
            top scorer for India                    | R Sharma is the top scorer with 7 off 2 balls, including 0 fours and 1 six
            Who is the best bowler?                 | A Singh has the best figures with 6 for 0 in 1 over
            What was the most expensive over?       | Over 1, bowled by M Starc, went for 9 runs and 1 wicket: 6 1 0 wd 0 W 1
            Which over was the most expensive?      | Over 1, bowled by M Starc, went for 9 runs and 1 wicket: 6 1 0 wd 0 W 1
            What happened in over 1 of the first innings? | Over 1, bowled by J Bumrah, went for 15 runs and 1 wicket: 4 4 6 0 W 1
            How many extras did Australia concede?  | India have received 1 extra: 1 wide, 0 no-balls, 0 byes and 0 leg byes
            How many wickets have Australia lost?   | Australia have lost 10 wickets
            Who got out last?                       | Wicket 1: Y Jaiswal, b Starc, at 8 in 0.5 overs
            Kohli vs Starc                          | V Kohli has 1 off 1 balls against M Starc
            Virat against Hazlewood                 | V Kohli has 2 off 2 balls against J Hazlewood
            What's the partnership?                 | R Sharma and V Kohli have put on 3 off 3 balls for wicket 2
            who opened for India                    | R Sharma and Y Jaiswal opened for India and put on 8 off 5 balls
            How many dot balls has Jaiswal faced?   | Y Jaiswal has faced 3 dot balls
            How many catches has Pant taken?        | R Pant has taken 1 catch and made 0 stumpings
            Any centuries?                          | Nobody has reached 100 in this game yet
            who hit the most sixes                  | The most sixes are by T Head and R Sharma, with 1
            Who won the toss?                       | Australia won the toss and chose to bat
            Who keeps wicket for India?             | R Pant keeps wicket for India
            Who keeps wicket for India? Is it the keeper Pant? | R Pant keeps wicket for India
            the cheapest over by India              | Over 2, bowled by A Singh, went for 0 runs and 6 wickets: W W W W W W
            the most expensive over by India        | Over 1, bowled by J Bumrah, went for 15 runs and 1 wicket: 4 4 6 0 W 1
            Tell me about Pant                      | R Pant has not batted or bowled in this game yet
            Will India win?                         | Nobody can know the result yet, and I do not guess
            """)
    void answersStartWithTheFactThatWasAskedFor(String question, String firstFact) {
        assertThat(ask(question, script.match()).facts()).as(question).first().isEqualTo(firstFact);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            How many runs did Tendulkar score?      | nobody called Tendulkar is playing in this match
            Is Dhoni playing?                       | nobody called Dhoni is playing in this match
            How old is Kohli?                       | the match data does not include it
            What is Smith's average?                | the match data does not include it
            What was the score after 10 overs?      | over 10 has not been completed yet
            What happened in over 15?               | over 15 has not been bowled in that innings
            Kohli vs Zampa                          | V Kohli and A Zampa have not faced each other in this game
            Who won the previous game?              | no earlier game has been completed yet
            Tell me a joke                          | it is not about something I can look up in this match
            """)
    void missingDataIsAdmitted(String question, String reason) {
        Findings found = ask(question, script.match());
        assertThat(found.missing()).as(question).isEqualTo(reason);
        assertThat(found.facts()).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {"Kuldeep Yadav", "Mitchell Starc", "Yadav", "Mitchell", "Compare Kohli and Rohit",
        "Rishabh Pant or Josh Inglis"})
    void namesAreMatchedInFullOrInPart(String question) {
        assertThat(reader.read(question, script.match()).players()).extracting(player -> player.fullName())
                .containsExactlyElementsOf(switch (question) {
                    case "Kuldeep Yadav" -> List.of("Kuldeep Yadav");
                    case "Mitchell Starc" -> List.of("Mitchell Starc");
                    case "Yadav" -> List.of("Suryakumar Yadav", "Kuldeep Yadav");
                    case "Mitchell" -> List.of("Mitchell Marsh", "Mitchell Starc");
                    case "Compare Kohli and Rohit" -> List.of("Rohit Sharma", "Virat Kohli");
                    default -> List.of("Rishabh Pant", "Josh Inglis");
                });
    }

    @Test
    void nothingBreaksBeforeTheFirstBall() {
        Match fresh = DemoMatch.create("demo");
        new MatchEngine().begin(fresh, Toss.of(DemoMatch.INDIA, Toss.Decision.BAT));
        when(balls.findByMatchIdAndCycleOrderBySeqAsc(anyString(), anyInt())).thenReturn(List.of());

        for (String question : new String[] {"score", "run rate", "how many needed", "overs left", "Kohli", "Kohli vs Starc",
            "top scorer", "best bowler", "partnership", "extras", "sixes", "last over", "this over", "wickets",
            "who is batting", "who opened", "strike rate", "fifty", "result", "What did Australia score?",
            "second innings score", "powerplay", "who hit the most fours", "dot balls by Bumrah"}) {
            Findings found = ask(question, fresh);
            assertThat(found.isMissing() || !found.facts().isEmpty()).as(question).isTrue();
        }
        assertThat(facts.everything(fresh)).isNotEmpty();
    }
}
