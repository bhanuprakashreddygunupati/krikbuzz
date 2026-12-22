package com.krikbuzz.ai;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class FactCheckTest {

    private static final List<String> FACTS = List.of(
            "V Kohli has 46 off 31 balls with 5 fours and 1 six, a strike rate of 148.40, and is not out",
            "India are 156/4 after 17.2 overs", "India need 17 runs from 16 balls");
    private static final List<String> NAMES = List.of("Kohli", "Pant", "Starc");

    @ParameterizedTest
    @ValueSource(strings = {
        "Kohli is unbeaten on 46 from 31 balls.",
        "India are 156/4 and need 17 from 16.",
        "His strike rate is 148.4.",
        "He has found the rope often.",
        "India need 17 runs from the 16 balls left after 17.2 overs.",
    })
    void acceptsWhatTheFactsSay(String text) {
        assertThat(FactCheck.passes(text, FACTS, NAMES)).as(text).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "Kohli has 47 off 31 balls.",
        "Pant is in fine form.",
        "Kohli closes in on his fifty.",
        "What a century this could be!",
        "India need 6.38 an over.",
        "KOHLI and STARC are having a duel.",
    })
    void rejectsNumbersNamesAndMilestonesThatAreNotThere(String text) {
        assertThat(FactCheck.passes(text, FACTS, NAMES)).as(text).isFalse();
    }
}
