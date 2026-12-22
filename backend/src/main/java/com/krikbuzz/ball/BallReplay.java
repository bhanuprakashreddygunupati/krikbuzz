package com.krikbuzz.ball;

import com.krikbuzz.common.ApiException;
import com.krikbuzz.match.MatchRepository;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;

/** Reads stored balls back. MongoDB, and not Redis, is what makes a reconnect complete. */
@Service
public class BallReplay {

    private final BallRepository balls;
    private final MatchRepository matches;

    public BallReplay(BallRepository balls, MatchRepository matches) {
        this.balls = balls;
        this.matches = matches;
    }

    /** Balls after {@code since}, oldest first. */
    public List<BallEvent> after(String matchId, long since, int limit) {
        return balls.findByMatchIdAndSeqGreaterThanOrderBySeqAsc(matchId, since, Limit.of(limit)).stream()
                .map(BallEvent::from)
                .toList();
    }

    /** Sequence number of the newest stored ball, or 0 before the first one. */
    public long latestSeq(String matchId) {
        return balls.findFirstByMatchIdOrderBySeqDesc(matchId).map(Ball::seq).orElse(0L);
    }

    public void requireMatch(String matchId) {
        if (!matches.existsById(matchId)) {
            throw ApiException.matchNotFound(matchId);
        }
    }
}
