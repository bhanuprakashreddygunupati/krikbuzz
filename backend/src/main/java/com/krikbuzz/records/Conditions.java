package com.krikbuzz.records;

/**
 * The conditions a game was played in. The arena rotates through a small book of pitches and weathers by cycle, so
 * every record carries a report the analysis can lean on — a green top and a dry turner reward very different
 * bowlers.
 */
final class Conditions {

    record Condition(String pitch, String weather) {
    }

    private static final String[] PITCHES = {
        "Green top — seam and swing for the quicks up front",
        "Flat belter — true bounce, nothing for the bowlers",
        "Dry turner — grip and turn for the spinners",
        "Two-paced — variable bounce, hard to trust the carry",
    };

    private static final String[] WEATHERS = {
        "Overcast, 21°C — heavy air, seamers like it",
        "Warm afternoon, 31°C — tired legs, straight boundaries",
        "Humid floodlit evening, 27°C — the ball will swing",
        "Clear evening, 24°C — barely a breath of wind",
    };

    private Conditions() {
    }

    static Condition forCycle(int cycle) {
        int index = Math.floorMod(cycle, PITCHES.length);
        return new Condition(PITCHES[index], WEATHERS[index]);
    }

    /** What a pitch like this tends to do to batters, in plain words. */
    static String pitchKnowledge(String pitch) {
        if (pitch == null) {
            return "The pitch report for this game was never written down.";
        }
        if (pitch.startsWith("Green top")) {
            return "On a green top the new ball moves: batters who plant the front foot early edge it to the cordon, "
                    + "so the first six overs belong to the seamers.";
        }
        if (pitch.startsWith("Flat belter")) {
            return "On a flat belter there is no devil in the pitch: batters can trust the bounce, and only pace "
                    + "off or a yorker at the death stops the scoring.";
        }
        if (pitch.startsWith("Dry turner")) {
            return "On a dry turner the ball grips and turns: batters who play away from the body against spin "
                    + "are the ones who perish, usually lbw or bowled.";
        }
        return "On a two-paced pitch the bounce cannot be trusted: batters who commit to the front foot early are "
                + "the ones caught in front or spliced to short cover.";
    }
}
