package com.krikbuzz.prediction;

import com.krikbuzz.auth.CurrentUser;
import com.krikbuzz.ball.BallRepository;
import com.krikbuzz.common.ApiException;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.MatchRepository;
import com.krikbuzz.match.MatchStatus;
import com.krikbuzz.match.UpcomingOver;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

@Service
public class PredictionService {

    private final PredictionRepository predictions;
    private final MatchRepository matches;
    private final BallRepository balls;
    private final Clock clock;

    public PredictionService(PredictionRepository predictions, MatchRepository matches, BallRepository balls,
            Clock clock) {
        this.predictions = predictions;
        this.matches = matches;
        this.balls = balls;
        this.clock = clock;
    }

    /**
     * Records a prediction for an over that has not started.
     *
     * @param innings null for the innings that the next over belongs to
     */
    public Prediction predict(CurrentUser fan, String matchId, Integer innings, int over, Bucket bucket) {
        Match match = matches.findById(matchId).orElseThrow(() -> ApiException.matchNotFound(matchId));
        if (match.getStatus() == MatchStatus.COMPLETED) {
            throw ApiException.conflict("PREDICTIONS_CLOSED", "This game is over. Predictions open with the next one.");
        }
        int inningsNumber = innings != null ? innings
                : match.upcomingOver().map(UpcomingOver::innings).orElse(match.currentInnings().getNumber());
        if (over >= match.getOversPerInnings()) {
            throw ApiException.badRequest("NO_SUCH_OVER",
                    "An innings has only %d overs".formatted(match.getOversPerInnings()));
        }
        if (match.hasStarted(inningsNumber, over)) {
            throw overStarted(over);
        }
        Prediction saved;
        try {
            saved = predictions.insert(new Prediction(null, matchId, match.getCycle(), fan.id(), fan.displayName(),
                    inningsNumber, over, bucket, Prediction.Status.PENDING, 0, null,
                    clock.instant().truncatedTo(ChronoUnit.MILLIS)));
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict("ALREADY_PREDICTED", "You have already predicted over " + (over + 1));
        }
        // The first ball may have been bowled since the check above. The ball log decides.
        if (balls.existsByMatchIdAndCycleAndInningsAndOver(matchId, match.getCycle(), inningsNumber, over)) {
            predictions.deleteById(saved.id());
            throw overStarted(over);
        }
        return saved;
    }

    /** The fan's predictions in the game being played now. */
    public List<Prediction> ofFan(CurrentUser fan, String matchId) {
        Match match = matches.findById(matchId).orElseThrow(() -> ApiException.matchNotFound(matchId));
        return predictions.findByMatchIdAndCycleAndUserIdOrderByInningsAscOverAsc(matchId, match.getCycle(), fan.id());
    }

    private static ApiException overStarted(int over) {
        return ApiException.conflict("OVER_STARTED",
                "Over %d has already started, so it can no longer be predicted".formatted(over + 1));
    }
}
