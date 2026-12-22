package com.krikbuzz.prediction;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * One fan's call for one over.
 *
 * @param cycle which game under this match id, because the demo match starts over again and again
 * @param over  zero-based, as in ball events
 * @param runs  what the over went for, or null until it has been settled
 */
@Document("predictions")
public record Prediction(
        @Id String id,
        String matchId,
        int cycle,
        String userId,
        String userName,
        int innings,
        int over,
        Bucket bucket,
        Status status,
        int points,
        Integer runs,
        Instant createdAt) {

    public enum Status {
        PENDING,
        SETTLED,
        /** The innings ended before the over was bowled. */
        VOID
    }
}
