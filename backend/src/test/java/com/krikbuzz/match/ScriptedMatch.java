package com.krikbuzz.match;

import com.krikbuzz.ball.Ball;
import com.krikbuzz.ball.TestBalls;
import java.util.ArrayList;
import java.util.List;

/**
 * A short game with known figures. Australia are all out for 15 in 2.3 overs. India are 11/1 after 1.2 overs, with
 * Kohli on strike, and need 5 more.
 */
public final class ScriptedMatch {

    private static final String BUMRAH = "ind-11";
    private static final String SINGH = "ind-10";
    private static final String STARC = "aus-9";
    private static final String HAZLEWOOD = "aus-11";

    private final MatchEngine engine = new MatchEngine();
    private final Match match = DemoMatch.create("demo");
    private final List<Ball> balls = new ArrayList<>();

    private ScriptedMatch() {
        engine.begin(match, Toss.of(DemoMatch.AUSTRALIA, Toss.Decision.BAT));
    }

    public static ScriptedMatch chase() {
        ScriptedMatch script = new ScriptedMatch();
        script.runs(BUMRAH, 4, 4, 6, 0);
        script.bowl(Delivery.wicket(BUMRAH, Wicket.of(DismissalType.CAUGHT, "ind-5")));
        script.runs(BUMRAH, 1);
        for (int i = 0; i < 6; i++) {
            script.bowl(Delivery.wicket(SINGH, Wicket.of(DismissalType.BOWLED, null)));
        }
        for (int i = 0; i < 3; i++) {
            script.bowl(Delivery.wicket(BUMRAH, Wicket.of(DismissalType.BOWLED, null)));
        }
        script.engine.beginSecondInnings(script.match);
        script.runs(STARC, 6, 1, 0);
        script.bowl(Delivery.wide(STARC, 0));
        script.runs(STARC, 0);
        script.bowl(Delivery.wicket(STARC, Wicket.of(DismissalType.BOWLED, null)));
        script.runs(STARC, 1);
        script.runs(HAZLEWOOD, 2, 0);
        return script;
    }

    private void runs(String bowlerId, int... runs) {
        for (int each : runs) {
            bowl(Delivery.runs(bowlerId, each));
        }
    }

    private void bowl(Delivery delivery) {
        Ball ball = TestBalls.of(match, engine.apply(match, delivery));
        match.advanceTo(ball.seq(), ball.createdAt());
        balls.add(ball);
    }

    public Match match() {
        return match;
    }

    public List<Ball> balls() {
        return balls;
    }
}
