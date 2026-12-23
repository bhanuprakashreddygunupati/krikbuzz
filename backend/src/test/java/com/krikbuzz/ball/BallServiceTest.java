package com.krikbuzz.ball;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.krikbuzz.IntegrationTest;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.MatchEngine;
import com.krikbuzz.match.MatchRepository;
import com.krikbuzz.simulator.Outcome;
import com.krikbuzz.simulator.SimulatedDeliveries;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Limit;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;

class BallServiceTest extends IntegrationTest {

    @Autowired
    private BallRepository balls;
    @Autowired
    private MatchRepository matches;
    @Autowired
    private MatchEngine engine;
    @Autowired
    private SimulatedDeliveries deliveries;

    private List<Ball> stored() {
        return balls.findByMatchIdAndSeqGreaterThanOrderBySeqAsc(matchId, 0, Limit.unlimited());
    }

    /** A second server: the same database, but its own queue of callers. */
    private BallService otherServer(List<Ball> published) {
        return new BallService(matches, balls, mongo, engine, published::add, event -> { }, Clock.systemUTC());
    }

    @Test
    @DisplayName("balls bowled at the same time on several servers get unique, gapless numbers")
    void concurrentBalls() throws Exception {
        int servers = 4;
        int each = 25;
        List<Ball> published = Collections.synchronizedList(new ArrayList<>());
        List<Callable<Void>> work = new ArrayList<>();
        for (int i = 0; i < servers; i++) {
            BallService server = otherServer(published);
            for (int thread = 0; thread < 2; thread++) {
                work.add(() -> {
                    for (int ball = 0; ball < each / 2; ball++) {
                        server.bowl(matchId, match -> deliveries.next(match, Outcome.ONE));
                    }
                    return null;
                });
            }
        }
        ExecutorService pool = Executors.newFixedThreadPool(work.size());
        try {
            for (Future<Void> done : pool.invokeAll(work)) {
                done.get();
            }
        } finally {
            pool.shutdownNow();
        }

        int total = servers * 2 * (each / 2);
        assertThat(stored()).extracting(Ball::seq).isEqualTo(range(1, total));
        assertThat(published).extracting(Ball::seq).as("each ball is published once")
                .containsExactlyInAnyOrderElementsOf(range(1, total));
        Match match = matches.findById(matchId).orElseThrow();
        assertThat(match.getLastSeq()).isEqualTo(total);
        assertThat(match.getCurrentScore().runs()).as("no ball is lost or counted twice").isEqualTo(total);
        assertThat(match.getCurrentScore().legalBalls()).isEqualTo(total);
        assertThat(stored().getLast().score()).isEqualTo(match.getCurrentScore());
    }

    @Test
    @DisplayName("a crash between storing a ball and updating the match is repaired by the next ball")
    void recoversFromACrash() {
        bowl(Outcome.ONE, 3);
        Match beforeCrash = matches.findById(matchId).orElseThrow();
        bowl(Outcome.SIX);
        // Put the match back to how it was before the last ball, as if the server had stopped at that point.
        Match afterwards = matches.findById(matchId).orElseThrow();
        mongo.remove(Query.query(Criteria.where("_id").is(matchId)), Match.class);
        mongo.getCollection("matches").insertOne(document(beforeCrash));

        Ball next = bowl(Outcome.ONE);

        assertThat(next.seq()).isEqualTo(5);
        assertThat(next.score().runs()).isEqualTo(3 + 6 + 1);
        assertThat(afterwards.getCurrentScore().runs()).isEqualTo(9);
        assertThat(matches.findById(matchId).orElseThrow().getLastSeq()).isEqualTo(5);
    }

    private org.bson.Document document(Match match) {
        org.bson.Document document = new org.bson.Document();
        mongo.getConverter().write(match, document);
        return document;
    }

    @Test
    void databaseRefusesASecondBallWithTheSameNumber() {
        Ball first = bowl(Outcome.ONE);
        Ball copy = new Ball("another-id", first.matchId(), first.seq(), first.cycle(), first.innings(), first.over(),
                first.ball(), first.runs(), first.legal(), first.extras(), first.wicket(), first.strikerId(),
                first.delivery(), first.label(), first.text(), first.review(), first.score(), first.createdAt());
        assertThatThrownBy(() -> mongo.insert(copy)).isInstanceOf(DuplicateKeyException.class);
    }

    @Test
    void sequenceContinuesIntoTheNextInningsAndTheNextGame() {
        while (matches.findById(matchId).orElseThrow().getCycle() == 1) {
            bowl(Outcome.RANDOM, 20);
        }
        List<Ball> all = stored();
        assertThat(all).extracting(Ball::seq).isEqualTo(range(1, all.size()));
        assertThat(all).extracting(Ball::innings).contains(1, 2);
        assertThat(all).extracting(Ball::cycle).isSorted().contains(1, 2);
        Match match = matches.findById(matchId).orElseThrow();
        assertThat(match.getCycleStartSeq())
                .isEqualTo(all.stream().filter(ball -> ball.cycle() == 1).count());
        assertThat(match.getRecentResults()).hasSize(1);
    }
}
