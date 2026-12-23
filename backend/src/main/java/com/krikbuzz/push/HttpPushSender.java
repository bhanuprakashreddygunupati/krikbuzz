package com.krikbuzz.push;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.interfaces.ECPrivateKey;
import java.time.Instant;
import java.util.Base64;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Posts encrypted payloads to the push service with a VAPID-signed request. A failure only means that one device
 * missed one notification; the live score is never held up by it.
 */
@Component
public class HttpPushSender implements PushSender {

    private static final Logger log = LoggerFactory.getLogger(HttpPushSender.class);

    private final VapidService vapid;
    private final HttpClient http = HttpClient.newHttpClient();

    public HttpPushSender(VapidService vapid) {
        this.vapid = vapid;
    }

    @Override
    public void send(PushSubscription subscription, byte[] body) {
        try {
            String key = vapid.publicKeyUrl();
            HttpRequest request = HttpRequest.newBuilder(URI.create(subscription.endpoint()))
                    .header("Authorization", "vapid t=" + token(subscription.endpoint()) + ", k=" + key)
                    .header("Content-Encoding", "aes128gcm")
                    .header("Content-Type", "application/octet-stream")
                    .header("TTL", "300")
                    .header("Urgency", "high")
                    .POST(HttpRequest.BodyPublishers.ofByteArray(body))
                    .build();
            HttpResponse<Void> response = http.send(request, HttpResponse.BodyHandlers.discarding());
            int status = response.statusCode();
            if (status >= 200 && status < 300) {
                log.debug("Push delivered to {}", subscription.endpoint());
            } else {
                log.info("Push service answered {} for {}", status, subscription.endpoint());
            }
        } catch (Exception e) {
            log.info("Push to {} failed: {}", subscription.endpoint(), e.toString());
        }
    }

    private String token(String endpoint) {
        URI uri = URI.create(endpoint);
        String audience = uri.getScheme() + "://" + uri.getAuthority();
        String header = "{\"typ\":\"JWT\",\"alg\":\"ES256\"}";
        String payload = "{\"aud\":\"" + audience + "\",\"exp\":" + (Instant.now().getEpochSecond() + 43200)
                + ",\"sub\":\"mailto:push@krikbuzz.live\"}";
        String signingInput = b64(header.getBytes(StandardCharsets.UTF_8)) + "." + b64(payload.getBytes(StandardCharsets.UTF_8));
        ECPrivateKey key = vapid.privateKey();
        byte[] signature = PushCrypto.signJwt(signingInput.getBytes(StandardCharsets.US_ASCII), key);
        return signingInput + "." + b64(signature);
    }

    private static String b64(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
