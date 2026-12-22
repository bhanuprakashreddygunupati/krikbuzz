package com.krikbuzz.simulator;

import com.krikbuzz.ball.Ball;
import com.krikbuzz.ball.BallService;
import com.krikbuzz.match.MatchLifecycle;
import com.krikbuzz.match.MatchNotInPlayException;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;

/** Bowls balls on request, skipping any innings or match break that is in the way. */
@Service
public class SimulationService {

    private final BallService balls;
    private final MatchLifecycle lifecycle;
    private final SimulatedDeliveries deliveries;

    public SimulationService(BallService balls, MatchLifecycle lifecycle, SimulatedDeliveries deliveries) {
        this.balls = balls;
        this.lifecycle = lifecycle;
        this.deliveries = deliveries;
    }

    public List<Ball> bowl(String matchId, Outcome outcome, int count) {
        List<Ball> bowled = new ArrayList<>(count);
        while (bowled.size() < count) {
            try {
                bowled.add(balls.bowl(matchId, match -> deliveries.next(match, outcome)));
            } catch (MatchNotInPlayException e) {
                lifecycle.resume(matchId);
            }
        }
        return bowled;
    }
}
