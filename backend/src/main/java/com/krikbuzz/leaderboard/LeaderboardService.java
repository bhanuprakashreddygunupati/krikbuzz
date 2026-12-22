package com.krikbuzz.leaderboard;

import static org.springframework.data.mongodb.core.query.Criteria.where;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.config.KrikbuzzProperties;
import com.krikbuzz.leaderboard.Leaderboard.Entry;
import com.krikbuzz.prediction.Bucket;
import com.krikbuzz.prediction.OversSettled;
import com.krikbuzz.prediction.Prediction;
import com.krikbuzz.prediction.Prediction.Status;
import com.krikbuzz.websocket.LiveMessages;
import com.krikbuzz.websocket.LiveMessages.Topic;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.dao.DataAccessException;
import org.springframework.data.domain.Sort;
import org.springframework.data.domain.Sort.Direction;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.aggregation.AggregationOperation;
import org.springframework.data.mongodb.core.aggregation.ConditionalOperators.Cond;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

/**
 * Ranks fans by the points of all their predictions for a match. The predictions in MongoDB are the source of truth and
 * Redis holds a short-lived copy of the top rows, so a burst of readers costs one query.
 *
 * <p>Ties are broken by the number of exact calls, then by fewer predictions, then by user id. The order is therefore
 * always the same for the same data.
 */
@Service
public class LeaderboardService {

    private static final Logger log = LoggerFactory.getLogger(LeaderboardService.class);
    private static final int SIZE = 100;
    private static final int LIVE_SIZE = 10;
    private static final Duration CACHE_TIME = Duration.ofSeconds(5);
    private static final Sort RANKING = Sort.by(Direction.DESC, "points", "correct")
            .and(Sort.by(Direction.ASC, "predictions", "userId"));

    /** One fan's predictions added up, before the ranking. */
    private record Total(String userId, String name, int points, int correct, int predictions) {

        Entry ranked(int rank) {
            return new Entry(rank, userId, name, points, correct, predictions);
        }
    }

    private final MongoTemplate mongo;
    private final StringRedisTemplate redis;
    private final ObjectMapper json;
    private final LiveMessages live;
    private final boolean cached;

    public LeaderboardService(MongoTemplate mongo, StringRedisTemplate redis, ObjectMapper json, LiveMessages live,
            KrikbuzzProperties properties) {
        this.mongo = mongo;
        this.redis = redis;
        this.json = json;
        this.live = live;
        this.cached = properties.realtime().redis();
    }

    /** Best fans first, at most 100. */
    public List<Entry> top(String matchId) {
        return fromCache(matchId).orElseGet(() -> refresh(matchId));
    }

    public Optional<Entry> of(String matchId, String userId) {
        Optional<Entry> listed = top(matchId).stream().filter(entry -> entry.userId().equals(userId)).findFirst();
        if (listed.isPresent()) {
            return listed;
        }
        return totals(matchId, Aggregation.match(where("userId").is(userId))).stream().findFirst()
                .map(own -> own.ranked(1 + totals(matchId, Aggregation.match(ahead(own))).size()));
    }

    @EventListener
    void on(OversSettled settled) {
        List<Entry> top = refresh(settled.matchId());
        live.toMatch(settled.matchId(), Topic.LEADERBOARD,
                new Leaderboard(top.subList(0, Math.min(LIVE_SIZE, top.size())), null));
    }

    private List<Entry> refresh(String matchId) {
        List<Entry> ranked = new ArrayList<>();
        for (Total total : totals(matchId, Aggregation.sort(RANKING), Aggregation.limit(SIZE))) {
            ranked.add(total.ranked(ranked.size() + 1));
        }
        toCache(matchId, ranked);
        return ranked;
    }

    /** Adds up each fan's predictions and then applies the given steps. */
    private List<Total> totals(String matchId, AggregationOperation... steps) {
        List<AggregationOperation> pipeline = new ArrayList<>(List.of(
                Aggregation.match(where("matchId").is(matchId).and("status").ne(Status.VOID)),
                Aggregation.group("userId")
                        .last("userName").as("name")
                        .sum("points").as("points")
                        .sum(Cond.when(where("points").is(Bucket.CORRECT)).then(1).otherwise(0)).as("correct")
                        .count().as("predictions"),
                Aggregation.project("name", "points", "correct", "predictions").and("_id").as("userId")));
        pipeline.addAll(List.of(steps));
        return mongo.aggregate(Aggregation.newAggregation(pipeline), Prediction.class, Total.class).getMappedResults();
    }

    private static Criteria ahead(Total own) {
        return new Criteria().orOperator(
                where("points").gt(own.points()),
                where("points").is(own.points()).and("correct").gt(own.correct()),
                where("points").is(own.points()).and("correct").is(own.correct())
                        .and("predictions").lt(own.predictions()),
                where("points").is(own.points()).and("correct").is(own.correct())
                        .and("predictions").is(own.predictions()).and("userId").lt(own.userId()));
    }

    private Optional<List<Entry>> fromCache(String matchId) {
        if (!cached) {
            return Optional.empty();
        }
        try {
            String body = redis.opsForValue().get(key(matchId));
            return body == null ? Optional.empty() : Optional.of(List.of(json.readValue(body, Entry[].class)));
        } catch (DataAccessException | JsonProcessingException e) {
            log.debug("Reading the leaderboard from MongoDB: {}", e.getMessage());
            return Optional.empty();
        }
    }

    private void toCache(String matchId, List<Entry> entries) {
        if (!cached) {
            return;
        }
        try {
            redis.opsForValue().set(key(matchId), json.writeValueAsString(entries), CACHE_TIME);
        } catch (DataAccessException | JsonProcessingException e) {
            log.debug("The leaderboard was not cached: {}", e.getMessage());
        }
    }

    private static String key(String matchId) {
        return "krikbuzz:leaderboard:" + matchId;
    }
}
