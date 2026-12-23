package com.krikbuzz.push;

import com.krikbuzz.common.ApiException;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Wicket alerts: browsers subscribe with the keys their push service gave them. */
@RestController
@RequestMapping("/api/push")
public class PushController {

    public record Keys(String p256dh, String auth) {
    }

    public record Subscribe(String endpoint, String matchId, Keys keys) {
    }

    public record Unsubscribe(String endpoint) {
    }

    private final PushService push;
    private final VapidService vapid;

    public PushController(PushService push, VapidService vapid) {
        this.push = push;
        this.vapid = vapid;
    }

    @GetMapping("/vapid-public-key")
    public Map<String, String> key() {
        return Map.of("key", vapid.publicKeyUrl());
    }

    @PostMapping("/subscribe")
    public ResponseEntity<Map<String, String>> subscribe(@RequestBody Subscribe request) {
        if (request.endpoint() == null || !request.endpoint().startsWith("https://")) {
            throw ApiException.badRequest("BAD_SUBSCRIPTION", "A subscription needs its https push endpoint");
        }
        if (request.matchId() == null || request.matchId().isBlank()) {
            throw ApiException.badRequest("BAD_SUBSCRIPTION", "A subscription names the match it follows");
        }
        if (request.keys() == null || request.keys().p256dh() == null || request.keys().auth() == null) {
            throw ApiException.badRequest("BAD_SUBSCRIPTION", "A subscription needs its p256dh and auth keys");
        }
        try {
            PushCrypto.unbase64url(request.keys().p256dh());
            PushCrypto.unbase64url(request.keys().auth());
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("BAD_SUBSCRIPTION", "The p256dh and auth keys are not base64url");
        }
        push.subscribe(request.endpoint(), request.matchId(), request.keys().p256dh(), request.keys().auth());
        return ResponseEntity.ok(Map.of("status", "subscribed"));
    }

    @PostMapping("/unsubscribe")
    public ResponseEntity<Map<String, String>> unsubscribe(@RequestBody Unsubscribe request) {
        if (request.endpoint() != null) {
            push.unsubscribe(request.endpoint());
        }
        return ResponseEntity.ok(Map.of("status", "unsubscribed"));
    }
}
