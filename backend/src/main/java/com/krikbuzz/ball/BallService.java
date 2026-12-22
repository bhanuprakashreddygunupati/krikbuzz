package com.krikbuzz.ball;

import com.krikbuzz.common.ApiException;
import com.krikbuzz.match.DeliveryResult;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.MatchEngine;
import com.krikbuzz.match.MatchNotInPlayException;
import com.krikbuzz.match.MatchRepository;
import com.krikbuzz.match.MatchStatus;
import java.time.Clock;
import java.time.Duration;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Limit;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Commits balls. The rule is persist first, publish second, and never wait for AI.
 *
 * <p>Several threads and several servers may try to bowl at the same moment. The unique index on
 * {@code (matchId, seq)} decides who wins: a ball is scored against the state after ball {@code n} and inserted as
 * {@code n + 1}. If someone else already took that number, the insert fails and the attempt starts again from the new
 * state. That gives every match one gapless sequence without a distributed lock or a multi-document transaction.
 *
 * <p>If a server dies between storing a ball and updating the match document, the next attempt finds the ball, applies
 * it to the older state and carries on.
 */
@Service
public class BallService {

    private static final Logger log = LoggerFactory.getLogger(BallService.class);
    /** A lost race means that another server made progress, so it takes a real pile-up to reach this. */
    private static final Duration PATIENCE = Duration.ofSeconds(5);

    private final MatchRepository matches;
    private final BallRepository balls;
    private final MongoTemplate mongo;
    private final MatchEngine engine;
    private final BallPublisher publisher;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    /** Queues callers inside this server, so that only other servers can cause a retry. */
    private final Map<String, ReentrantLock> queues = new ConcurrentHashMap<>();

    public BallService(MatchRepository matches, BallRepository balls, MongoTemplate mongo, MatchEngine engine,
            BallPublisher publisher, ApplicationEventPublisher events, Clock clock) {
        this.matches = matches;
        this.balls = balls;
        this.mongo = mongo;
        this.engine = engine;
        this.publisher = publisher;
        this.events = events;
        this.clock = clock;
    }

    /**
     * Bowls one ball and returns it once it is stored and published.
     *
     * @throws MatchNotInPlayException at a break or after the match has finished
     */
    public Ball bowl(String matchId, DeliveryPlanner planner) {
        ReentrantLock queue = queues.computeIfAbsent(matchId, id -> new ReentrantLock(true));
        queue.lock();
        try {
            long giveUpAt = System.nanoTime() + PATIENCE.toNanos();
            while (true) {
                Match match = currentState(matchId);
                if (match.getStatus() != MatchStatus.LIVE) {
                    throw new MatchNotInPlayException(match);
                }
                DeliveryResult result = engine.apply(match, planner.plan(match));
                Ball ball = Ball.of(match, match.getLastSeq() + 1, result,
                        clock.instant().truncatedTo(ChronoUnit.MILLIS));
                if (store(ball)) {
                    advance(match, ball);
                    announce(match, ball, result);
                    return ball;
                }
                if (System.nanoTime() - giveUpAt > 0) {
                    throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "MATCH_BUSY",
                            "Too many balls are being bowled at once. Try again.");
                }
            }
        } finally {
            queue.unlock();
        }
    }

    /** Loads the match, first applying any stored ball that its document does not include yet. */
    private Match currentState(String matchId) {
        Match match = matches.findById(matchId).orElseThrow(() -> ApiException.matchNotFound(matchId));
        List<Ball> missing = balls.findByMatchIdAndSeqGreaterThanOrderBySeqAsc(
                matchId, match.getLastSeq(), Limit.unlimited());
        for (Ball ball : missing) {
            log.info("Match {} is behind its ball log; applying ball {}", matchId, ball.seq());
            engine.apply(match, ball.delivery());
            advance(match, ball);
        }
        return match;
    }

    /** Returns false when another server has already used this sequence number. */
    private boolean store(Ball ball) {
        try {
            mongo.insert(ball);
            return true;
        } catch (DuplicateKeyException e) {
            log.debug("Ball {} was taken by another server", ball.id());
            return false;
        }
    }

    private void advance(Match match, Ball ball) {
        match.advanceTo(ball.seq(), ball.createdAt());
        try {
            matches.save(match);
        } catch (OptimisticLockingFailureException e) {
            // Another server saw the stored ball and moved the match on first. Both computed the same state.
            log.debug("Match {} was already advanced past ball {}", match.getId(), ball.seq());
        }
    }

    private void announce(Match match, Ball ball, DeliveryResult result) {
        publisher.publish(ball);
        try {
            events.publishEvent(new BallCommitted(match, ball, result.overFinished(), result.inningsFinished(),
                    result.matchFinished()));
        } catch (RuntimeException e) {
            log.error("A follow-up to ball {} failed; the ball itself is stored and published", ball.id(), e);
        }
    }
}
