package com.krikbuzz.push;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * One browser's push subscription for one match. The {@code endpoint} is the push service URL; {@code p256dh} and
 * {@code auth} are the browser's public key and auth secret.
 */
@Document("pushSubscriptions")
public record PushSubscription(
        @Id String id,
        @Indexed(unique = true) String endpoint,
        String matchId,
        String p256dh,
        String auth,
        Instant createdAt) {

    public static PushSubscription of(String endpoint, String matchId, String p256dh, String auth, Instant at) {
        return new PushSubscription(null, endpoint, matchId, p256dh, auth, at);
    }
}
