package com.krikbuzz.match;

import static com.krikbuzz.match.Player.BowlingStyle.NONE;
import static com.krikbuzz.match.Player.BowlingStyle.PACE;
import static com.krikbuzz.match.Player.BowlingStyle.SPIN;
import static com.krikbuzz.match.PlayerRole.ALL_ROUNDER;
import static com.krikbuzz.match.PlayerRole.BATTER;
import static com.krikbuzz.match.PlayerRole.BOWLER;
import static com.krikbuzz.match.PlayerRole.KEEPER;

import java.util.List;

/** The simulated match that every visitor sees. Names are illustrative and the scores are made up by the simulator. */
public final class DemoMatch {

    public static final String ID = "demo";

    public static final Team INDIA = new Team("ind", "India", "IND", List.of(
            new Player("ind-1", "R Sharma", "Rohit Sharma", BATTER, NONE, 9, 0),
            new Player("ind-2", "Y Jaiswal", "Yashasvi Jaiswal", BATTER, NONE, 8, 0),
            new Player("ind-3", "V Kohli", "Virat Kohli", BATTER, NONE, 10, 0),
            new Player("ind-4", "S Yadav", "Suryakumar Yadav", BATTER, NONE, 9, 0),
            new Player("ind-5", "R Pant", "Rishabh Pant", KEEPER, NONE, 8, 0),
            new Player("ind-6", "H Pandya", "Hardik Pandya", ALL_ROUNDER, PACE, 8, 7),
            new Player("ind-7", "R Jadeja", "Ravindra Jadeja", ALL_ROUNDER, SPIN, 7, 7),
            new Player("ind-8", "A Patel", "Axar Patel", ALL_ROUNDER, SPIN, 6, 7),
            new Player("ind-9", "K Yadav", "Kuldeep Yadav", BOWLER, SPIN, 3, 9),
            new Player("ind-10", "A Singh", "Arshdeep Singh", BOWLER, PACE, 2, 8),
            new Player("ind-11", "J Bumrah", "Jasprit Bumrah", BOWLER, PACE, 1, 10)));

    public static final Team AUSTRALIA = new Team("aus", "Australia", "AUS", List.of(
            new Player("aus-1", "T Head", "Travis Head", BATTER, NONE, 9, 0),
            new Player("aus-2", "D Warner", "David Warner", BATTER, NONE, 9, 0),
            new Player("aus-3", "M Marsh", "Mitchell Marsh", ALL_ROUNDER, PACE, 8, 6),
            new Player("aus-4", "S Smith", "Steve Smith", BATTER, NONE, 8, 0),
            new Player("aus-5", "G Maxwell", "Glenn Maxwell", ALL_ROUNDER, SPIN, 9, 6),
            new Player("aus-6", "J Inglis", "Josh Inglis", KEEPER, NONE, 8, 0),
            new Player("aus-7", "M Stoinis", "Marcus Stoinis", ALL_ROUNDER, PACE, 7, 6),
            new Player("aus-8", "P Cummins", "Pat Cummins", BOWLER, PACE, 5, 9),
            new Player("aus-9", "M Starc", "Mitchell Starc", BOWLER, PACE, 3, 9),
            new Player("aus-10", "A Zampa", "Adam Zampa", BOWLER, SPIN, 2, 9),
            new Player("aus-11", "J Hazlewood", "Josh Hazlewood", BOWLER, PACE, 1, 9)));

    private DemoMatch() {
    }

    public static Match create(String id) {
        return new Match(id, "Demo Match", "T20", "Krikbuzz Arena", 20, List.of(INDIA, AUSTRALIA));
    }
}
