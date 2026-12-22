package com.krikbuzz.chat;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class WordFilterTest {

    private final WordFilter filter = new WordFilter();

    @ParameterizedTest
    @ValueSource(strings = {
        "you are an idiot", "You IDIOTS", "what the fuck", "f u c k this", "f.u.c.k", "fuuuuck off", "f**k you",
        "f*ck", "sh1t bowling", "you $hit", "b1tch", "fück", "stop it a$$hole", "chutiya hai tu", "bhenchod",
        "you are so stupid", "ur trash mate", "you're a loser", "stupid you", "kys", "go kill yourself",
        "I will kill you", "hope you die", "nobody likes you, you pathetic clown", "BITCHES", "fucking useless",
    })
    void blocks(String text) {
        assertThat(filter.isAbusive(text)).as(text).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "What a shot!", "SIX! That was massive", "Bumrah is killing it today", "stupid shot, he threw it away",
        "that was a dumb review", "146 kph!!", "India need 17 from 16", "Kohli's cover drive ***** five stars",
        "Pant is a beast", "you beauty!", "are you watching?", "shot of the day", "class act from Smith",
        "Scunthorpe fans watching from here", "Hitman for a reason", "the pitch is dead", "Come on Aussies!",
        "we will destroy them", "he was hung out to dry", "assassin of spin", "well bowled, Zampa", "good ball mate",
        "a b c d e", "W W W hat-trick!", "Kya shot tha bhai", "sugar", "you are useful with the ball",
    })
    void allows(String text) {
        assertThat(filter.isAbusive(text)).as(text).isFalse();
    }
}
