package com.krikbuzz.simulator;

import com.krikbuzz.ball.BallService;
import com.krikbuzz.config.KrikbuzzProperties;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.MatchLifecycle;
import com.krikbuzz.match.MatchNotInPlayException;
import com.krikbuzz.match.MatchRepository;
import com.krikbuzz.match.MatchStatus;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Keeps the configured matches going for ever, one ball per interval, on whichever server holds the lease. */
@Component
@ConditionalOnProperty(name = "krikbuzz.simulator.enabled", havingValue = "true", matchIfMissing = true)
public class MatchSimulator {

    private static final Logger log = LoggerFactory.getLogger(MatchSimulator.class);

    private final KrikbuzzProperties.Simulator settings;
    private final SimulatorLease lease;
    private final MatchRepository matches;
    private final MatchLifecycle lifecycle;
    private final BallService balls;
    private final SimulatedDeliveries deliveries;
    private final Clock clock;
    private final Map<String, Instant> nextMoveAt = new ConcurrentHashMap<>();

    public MatchSimulator(KrikbuzzProperties properties, SimulatorLease lease, MatchRepository matches,
            MatchLifecycle lifecycle, BallService balls, SimulatedDeliveries deliveries, Clock clock) {
        this.settings = properties.simulator();
        this.lease = lease;
        this.matches = matches;
        this.lifecycle = lifecycle;
        this.balls = balls;
        this.deliveries = deliveries;
        this.clock = clock;
    }

    @Scheduled(fixedDelay = 100)
    void tick() {
        for (String matchId : settings.matches()) {
            try {
                if (lease.hold(matchId) && isDue(matchId)) {
                    nextMoveAt.put(matchId, clock.instant().plus(move(matchId)));
                }
            } catch (RuntimeException e) {
                log.error("Could not advance match {}; trying again shortly", matchId, e);
                nextMoveAt.put(matchId, clock.instant().plus(settings.interval()));
            }
        }
    }

    private boolean isDue(String matchId) {
        Instant due = nextMoveAt.get(matchId);
        return due == null || !clock.instant().isBefore(due);
    }

    /** Makes one move and returns how long to wait before the next one. */
    private Duration move(String matchId) {
        Match match = matches.findById(matchId).orElse(null);
        if (match == null) {
            return settings.interval();
        }
        if (match.getStatus() != MatchStatus.LIVE) {
            boolean newGame = match.getStatus() == MatchStatus.COMPLETED;
            lifecycle.resume(matchId);
            return newGame ? settings.openingDelay() : settings.interval();
        }
        try {
            balls.bowl(matchId, state -> deliveries.next(state, Outcome.RANDOM));
        } catch (MatchNotInPlayException e) {
            log.debug("Play in match {} stopped before this ball", matchId);
        }
        return pauseAfter(matches.findById(matchId).map(Match::getStatus).orElse(MatchStatus.LIVE));
    }

    private Duration pauseAfter(MatchStatus status) {
        return switch (status) {
            case LIVE -> settings.interval();
            case INNINGS_BREAK -> settings.inningsBreak();
            case COMPLETED -> settings.matchBreak();
        };
    }
}
