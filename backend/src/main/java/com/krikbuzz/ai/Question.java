package com.krikbuzz.ai;

import com.krikbuzz.match.Player;
import java.util.List;

/**
 * A fan's question after classification.
 *
 * @param players  players it mentions
 * @param teamId   team it mentions, or null
 * @param innings  innings it mentions, or null
 * @param over     which over it is about
 * @param stranger someone it asks about who is not in this match, or null
 */
record Question(String text, Topic topic, List<Player> players, String teamId, Integer innings, OverChoice over,
        String stranger) {

    enum Topic {
        SCORE, SCORE_AFTER, RUN_RATE, CHASE, OVERS_LEFT, PLAYER, HEAD_TO_HEAD, TOP_SCORER, STRIKE_RATES, MILESTONES,
        OPENERS, KEEPERS, BEST_BOWLER, PARTNERSHIP, EXTRAS, BOUNDARIES, OVER, WICKETS, AT_THE_CREASE, TOSS, VENUE,
        LINE_UP, RESULT, PAST_RESULTS, PROSPECTS, OTHER
    }

    /** @param number one-based, as people say it; only set for NUMBERED and AFTER */
    record OverChoice(Kind kind, Integer number) {

        enum Kind { NUMBERED, AFTER, CURRENT, LAST, MOST_EXPENSIVE, CHEAPEST }
    }

    boolean mentions(String... words) {
        String lower = " " + text.toLowerCase().replaceAll("[^a-z0-9]+", " ") + " ";
        for (String word : words) {
            if (lower.contains(" " + word + " ")) {
                return true;
            }
        }
        return false;
    }
}
