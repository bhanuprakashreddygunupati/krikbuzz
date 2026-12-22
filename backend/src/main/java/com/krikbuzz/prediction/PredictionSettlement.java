package com.krikbuzz.prediction;

import static org.springframework.data.mongodb.core.query.Criteria.where;

import com.krikbuzz.ball.Ball;
import com.krikbuzz.ball.BallCommitted;
import com.krikbuzz.ball.BallRepository;
import com.krikbuzz.match.Innings;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.MatchRepository;
import com.krikbuzz.prediction.OversSettled.SettledOver;
import com.krikbuzz.prediction.Prediction.Status;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.core.task.TaskExecutor;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Component;

/**
 * Awards points when an over ends. Each run looks at every over that still has open predictions, so overs whose server
 * stopped half-way are settled the next time. Only open predictions are updated, which makes a repeat harmless.
 */
@Component
public class PredictionSettlement {

    private static final Logger log = LoggerFactory.getLogger(PredictionSettlement.class);

    private final MongoTemplate mongo;
    private final BallRepository balls;
    private final MatchRepository matches;
    private final ApplicationEventPublisher events;
    private final TaskExecutor worker;

    public PredictionSettlement(MongoTemplate mongo, BallRepository balls, MatchRepository matches,
            ApplicationEventPublisher events, @Qualifier("afterBall") TaskExecutor worker) {
        this.mongo = mongo;
        this.balls = balls;
        this.matches = matches;
        this.events = events;
        this.worker = worker;
    }

    private record PredictedOver(int cycle, int innings, int over) {
    }

    @EventListener
    void on(BallCommitted committed) {
        if (committed.overFinished()) {
            worker.execute(() -> settle(committed.match()));
        }
    }

    @EventListener(ApplicationReadyEvent.class)
    void settleWhatIsLeftOver() {
        worker.execute(() -> matches.findAll().forEach(this::settle));
    }

    void settle(Match match) {
        List<SettledOver> settled = new ArrayList<>();
        for (PredictedOver open : openOvers(match.getId())) {
            try {
                if (!isDecided(match, open)) {
                    continue;
                }
                List<Ball> bowled = balls.findByMatchIdAndCycleAndInningsAndOverOrderBySeqAsc(
                        match.getId(), open.cycle(), open.innings(), open.over());
                if (bowled.isEmpty()) {
                    update(match.getId(), open, null, Update.update("status", Status.VOID));
                } else {
                    settled.add(award(match.getId(), open, bowled.stream().mapToInt(Ball::runs).sum()));
                }
            } catch (RuntimeException e) {
                log.error("Could not settle over {} of match {}; trying again after the next over",
                        open, match.getId(), e);
            }
        }
        if (!settled.isEmpty()) {
            events.publishEvent(new OversSettled(match.getId(), settled));
        }
    }

    private SettledOver award(String matchId, PredictedOver open, int runs) {
        Bucket.pointsForEach(runs).forEach((bucket, points) -> update(matchId, open, bucket,
                Update.update("status", Status.SETTLED).set("points", points).set("runs", runs)));
        return new SettledOver(open.cycle(), open.innings(), open.over(), runs);
    }

    private void update(String matchId, PredictedOver over, Bucket bucket, Update update) {
        Criteria open = where("matchId").is(matchId).and("cycle").is(over.cycle()).and("innings").is(over.innings())
                .and("over").is(over.over()).and("status").is(Status.PENDING);
        if (bucket != null) {
            open.and("bucket").is(bucket);
        }
        mongo.updateMulti(Query.query(open), update, Prediction.class);
    }

    private List<PredictedOver> openOvers(String matchId) {
        return mongo.aggregate(Aggregation.newAggregation(
                Aggregation.match(where("matchId").is(matchId).and("status").is(Status.PENDING)),
                Aggregation.group("cycle", "innings", "over"),
                // The key of a group is nested under _id. Without this step it would not be found there.
                Aggregation.project("cycle", "innings", "over")), Prediction.class, PredictedOver.class)
                .getMappedResults();
    }

    /** An over is decided when it is finished, or can no longer be bowled because its innings or game has ended. */
    private static boolean isDecided(Match match, PredictedOver open) {
        if (open.cycle() != match.getCycle() || match.getResult() != null) {
            return true;
        }
        Optional<Innings> innings = match.getInnings().stream()
                .filter(candidate -> candidate.getNumber() == open.innings())
                .findFirst();
        return innings.isPresent() && (innings.get().isComplete()
                || innings.get().over(open.over()).filter(over -> over.finished()).isPresent());
    }
}
