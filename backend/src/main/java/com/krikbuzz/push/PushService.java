package com.krikbuzz.push;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.ball.BallCommitted;
import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.event.EventListener;
import org.springframework.core.task.TaskExecutor;
import org.springframework.stereotype.Service;

/** Remembers who wants wicket alerts and sends them when one falls. Never holds up the live feed. */
@Service
public class PushService {

    private static final Logger log = LoggerFactory.getLogger(PushService.class);

    private final PushSubscriptionRepository subscriptions;
    private final PushSender sender;
    private final ObjectMapper json;
    private final TaskExecutor pushWorker;
    private final Clock clock;

    public PushService(PushSubscriptionRepository subscriptions, PushSender sender, ObjectMapper json,
            @Qualifier("aiWorker") TaskExecutor pushWorker, Clock clock) {
        this.subscriptions = subscriptions;
        this.sender = sender;
        this.json = json;
        this.pushWorker = pushWorker;
        this.clock = clock;
    }

    public PushSubscription subscribe(String endpoint, String matchId, String p256dh, String auth) {
        subscriptions.deleteByEndpoint(endpoint);
        return subscriptions.save(PushSubscription.of(endpoint, matchId, p256dh, auth, Instant.now(clock)));
    }

    public void unsubscribe(String endpoint) {
        subscriptions.deleteByEndpoint(endpoint);
    }

    @EventListener
    public void on(BallCommitted committed) {
        if (committed.ball().wicket() == null) {
            return;
        }
        List<PushSubscription> watching = subscriptions.findByMatchId(committed.ball().matchId());
        if (watching.isEmpty()) {
            return;
        }
        try {
            pushWorker.execute(() -> notifyOf(committed, watching));
        } catch (RuntimeException e) {
            log.debug("Wicket alerts skipped: {}", e.toString());
        }
    }

    private void notifyOf(BallCommitted committed, List<PushSubscription> watching) {
        byte[] payload;
        try {
            payload = json.writeValueAsBytes(payload(committed));
        } catch (Exception e) {
            log.warn("Cannot write the wicket alert: {}", e.toString());
            return;
        }
        for (PushSubscription subscription : watching) {
            sender.send(subscription, PushCrypto.encrypt(payload,
                    PushCrypto.unbase64url(subscription.p256dh()), PushCrypto.unbase64url(subscription.auth())));
        }
    }

    private Map<String, Object> payload(BallCommitted committed) {
        Map<String, Object> alert = new HashMap<>();
        alert.put("title", "WICKET!");
        alert.put("body", committed.ball().text());
        alert.put("matchId", committed.ball().matchId());
        alert.put("seq", committed.ball().seq());
        alert.put("url", "/matches/" + committed.ball().matchId());
        alert.put("tag", "wicket:" + committed.ball().matchId());
        return alert;
    }
}
