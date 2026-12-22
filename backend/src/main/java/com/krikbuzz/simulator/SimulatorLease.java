package com.krikbuzz.simulator;

import static org.springframework.data.mongodb.core.query.Criteria.where;

import com.krikbuzz.config.CoreConfig.ServerId;
import com.krikbuzz.config.KrikbuzzProperties;
import jakarta.annotation.PreDestroy;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Component;

/**
 * Lets only one server simulate a given match. The lease runs out if its owner stops renewing it, and another server
 * then takes over. It lives in MongoDB and not Redis because nothing can be bowled without MongoDB anyway.
 *
 * <p>If clocks disagree and two servers briefly both believe they are in charge, the ball sequence is still safe. The
 * unique index in {@link com.krikbuzz.ball.BallService} guarantees that, not this lease.
 */
@Component
public class SimulatorLease {

    @Document("simulator_leases")
    public record Lease(@Id String matchId, String owner, Instant expiresAt) {
    }

    private final MongoTemplate mongo;
    private final Clock clock;
    private final String serverId;
    private final Duration duration;
    private final Map<String, Instant> heldUntil = new ConcurrentHashMap<>();

    public SimulatorLease(MongoTemplate mongo, Clock clock, ServerId serverId, KrikbuzzProperties properties) {
        this.mongo = mongo;
        this.clock = clock;
        this.serverId = serverId.value();
        this.duration = properties.simulator().lease();
    }

    /** Whether this server is in charge of the match now. Acquires or renews the lease when needed. */
    public boolean hold(String matchId) {
        Instant now = clock.instant();
        Instant until = heldUntil.get(matchId);
        if (until != null && now.isBefore(until.minus(duration.dividedBy(2)))) {
            return true;
        }
        boolean acquired = acquire(matchId, now);
        if (acquired) {
            heldUntil.put(matchId, now.plus(duration));
        } else {
            heldUntil.remove(matchId);
        }
        return acquired;
    }

    private boolean acquire(String matchId, Instant now) {
        Query mineOrExpired = Query.query(where("_id").is(matchId).orOperator(
                Criteria.where("owner").is(serverId), Criteria.where("expiresAt").lt(now)));
        Update claim = new Update().set("owner", serverId).set("expiresAt", now.plus(duration));
        try {
            // When another server holds the lease nothing matches, so the upsert inserts and hits its _id.
            mongo.findAndModify(mineOrExpired, claim, FindAndModifyOptions.options().upsert(true).returnNew(true),
                    Lease.class);
            return true;
        } catch (DuplicateKeyException e) {
            return false;
        }
    }

    /** Hands over at once on a normal shutdown, without making the next server wait for the lease to run out. */
    @PreDestroy
    void release() {
        heldUntil.keySet().forEach(matchId ->
                mongo.remove(Query.query(where("_id").is(matchId).and("owner").is(serverId)), Lease.class));
    }
}
