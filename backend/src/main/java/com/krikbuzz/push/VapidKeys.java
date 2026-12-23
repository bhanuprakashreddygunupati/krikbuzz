package com.krikbuzz.push;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/** The server's VAPID identity, generated once and kept so restarts do not orphan subscriptions. */
@Document("vapidKeys")
public record VapidKeys(@Id String id, String publicKey, String privateKey) {

    public static VapidKeys of(String publicKey, String privateKey) {
        return new VapidKeys("vapid", publicKey, privateKey);
    }
}
