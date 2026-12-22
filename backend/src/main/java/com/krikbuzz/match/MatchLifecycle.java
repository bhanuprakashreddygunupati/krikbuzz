package com.krikbuzz.match;

import com.krikbuzz.common.ApiException;
import com.krikbuzz.config.KrikbuzzProperties;
import java.util.List;
import java.util.random.RandomGenerator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Service;

/** Creates the simulated matches and moves a match on from the innings break or from a finished game. */
@Service
public class MatchLifecycle implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(MatchLifecycle.class);

    private final MatchRepository matches;
    private final MatchEngine engine;
    private final RandomGenerator random;
    private final ApplicationEventPublisher events;
    private final List<String> simulated;

    public MatchLifecycle(MatchRepository matches, MatchEngine engine, RandomGenerator random,
            ApplicationEventPublisher events, KrikbuzzProperties properties) {
        this.matches = matches;
        this.engine = engine;
        this.random = random;
        this.events = events;
        this.simulated = properties.simulator().matches();
    }

    @Override
    public void run(ApplicationArguments args) {
        simulated.forEach(this::create);
    }

    /** Creates a match with this id, unless there already is one. */
    public void create(String matchId) {
        if (matches.existsById(matchId)) {
            return;
        }
        Match match = DemoMatch.create(matchId);
        engine.begin(match, toss(match));
        try {
            matches.insert(match);
            log.info("Created match '{}'", matchId);
        } catch (DuplicateKeyException e) {
            log.info("Another server created match '{}' first", matchId);
        }
    }

    /**
     * Starts the next innings, or the next game when the match is over. A match already in play is returned unchanged,
     * so servers can race to call this and only one of them has any effect.
     */
    public Match resume(String matchId) {
        while (true) {
            Match match = matches.findById(matchId).orElseThrow(() -> ApiException.matchNotFound(matchId));
            switch (match.getStatus()) {
                case LIVE -> {
                    return match;
                }
                case INNINGS_BREAK -> engine.beginSecondInnings(match);
                case COMPLETED -> engine.begin(match, toss(match));
            }
            try {
                Match resumed = matches.save(match);
                events.publishEvent(new PlayResumed(resumed));
                return resumed;
            } catch (OptimisticLockingFailureException e) {
                log.debug("Another server moved match {} on first", matchId);
            }
        }
    }

    private Toss toss(Match match) {
        List<Team> teams = match.getTeams();
        return Toss.of(teams.get(random.nextInt(teams.size())),
                random.nextBoolean() ? Toss.Decision.BAT : Toss.Decision.BOWL);
    }
}
