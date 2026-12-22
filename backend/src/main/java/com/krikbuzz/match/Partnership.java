package com.krikbuzz.match;

/** Runs added for a wicket. Extras count towards the stand but towards neither batter. */
public record Partnership(
        int wicket,
        String batter1Id,
        String batter1,
        int batter1Runs,
        int batter1Balls,
        String batter2Id,
        String batter2,
        int batter2Runs,
        int batter2Balls,
        int runs,
        int balls,
        boolean unbroken) {

    static Partnership between(int wicket, BatterLine first, BatterLine second) {
        return new Partnership(wicket, first.playerId(), first.name(), 0, 0,
                second.playerId(), second.name(), 0, 0, 0, 0, true);
    }

    Partnership plus(Delivery delivery, String strikerId) {
        int faced = delivery.isFaced() ? 1 : 0;
        boolean first = batter1Id.equals(strikerId);
        return new Partnership(wicket,
                batter1Id, batter1, batter1Runs + (first ? delivery.batRuns() : 0), batter1Balls + (first ? faced : 0),
                batter2Id, batter2, batter2Runs + (first ? 0 : delivery.batRuns()), batter2Balls + (first ? 0 : faced),
                runs + delivery.totalRuns(), balls + faced, unbroken);
    }

    Partnership broken() {
        return new Partnership(wicket, batter1Id, batter1, batter1Runs, batter1Balls,
                batter2Id, batter2, batter2Runs, batter2Balls, runs, balls, false);
    }
}
