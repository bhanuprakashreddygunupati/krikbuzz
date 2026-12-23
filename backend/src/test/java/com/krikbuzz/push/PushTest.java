package com.krikbuzz.push;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.IntegrationTest;
import com.krikbuzz.simulator.Outcome;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyFactory;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECPoint;
import java.security.spec.ECPublicKeySpec;
import java.util.Base64;
import java.util.Map;
import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** A wicket wakes every device subscribed to the match, with an alert the browser can decrypt. */
class PushTest extends IntegrationTest {

    @Autowired
    ObjectMapper json;
    @MockitoBean
    PushSender sender;

    private final KeyPair device = PushCrypto.generateKeys();
    private final byte[] auth = new byte[16];
    private final ObjectMapper reading = new ObjectMapper();

    @Test
    void wicketsReachEverySubscriberOfTheMatch() throws Exception {
        String endpoint = "https://push.example.test/device-1";
        subscribe(endpoint);

        bowl(Outcome.WICKET);

        ArgumentCaptor<byte[]> body = ArgumentCaptor.forClass(byte[].class);
        verify(sender, timeout(8000)).send(any(PushSubscription.class), body.capture());
        JsonNode alert = reading.readTree(open(body.getValue()));
        assertThat(alert.get("title").asText()).isEqualTo("WICKET!");
        assertThat(alert.get("matchId").asText()).isEqualTo(matchId);
        assertThat(alert.get("body").asText()).isNotBlank();
    }

    @Test
    void anUnsubscribedDeviceHearsNothing() {
        String endpoint = "https://push.example.test/device-2";
        subscribe(endpoint);
        post("/api/push/unsubscribe", signUp(), Map.of("endpoint", endpoint));

        bowl(Outcome.WICKET);

        verify(sender, after(2000).never()).send(any(), any());
    }

    @Test
    void thePublicKeyIsWhatTheBrowserSubscribesWith() {
        ResponseEntity<JsonNode> key = get("/api/push/vapid-public-key", null);

        byte[] point = Base64.getUrlDecoder().decode(key.getBody().get("key").asText());
        assertThat(point).hasSize(65).startsWith((byte) 4);
    }

    private void subscribe(String endpoint) {
        ResponseEntity<JsonNode> response = post("/api/push/subscribe", signUp(), Map.of(
                "endpoint", endpoint,
                "matchId", matchId,
                "keys", Map.of(
                        "p256dh", Base64.getUrlEncoder().withoutPadding().encodeToString(PushCrypto.rawPoint(device.getPublic())),
                        "auth", Base64.getUrlEncoder().withoutPadding().encodeToString(auth))));

        assertThat(response.getStatusCode().is2xxSuccessful()).isTrue();
    }

    /** The receiving end of RFC 8291, so the test opens the alert like a browser would. */
    private byte[] open(byte[] body) throws Exception {
        ByteBuffer frame = ByteBuffer.wrap(body);
        byte[] salt = new byte[16];
        frame.get(salt);
        frame.getInt();
        frame.get();
        byte[] senderPublic = new byte[65];
        frame.get(senderPublic);
        byte[] sealed = new byte[frame.remaining()];
        frame.get(sealed);

        KeyAgreement agreement = KeyAgreement.getInstance("ECDH");
        agreement.init(device.getPrivate());
        agreement.doPhase(KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(
                new ECPoint(new java.math.BigInteger(1, java.util.Arrays.copyOfRange(senderPublic, 1, 33)),
                        new java.math.BigInteger(1, java.util.Arrays.copyOfRange(senderPublic, 33, 65))),
                ((ECPublicKey) device.getPublic()).getParams())), true);
        byte[] shared = agreement.generateSecret();

        byte[] prk = hmac(auth, shared);
        byte[] ikm = expand(prk, concat("WebPush: info".getBytes(StandardCharsets.UTF_8), new byte[] {0},
                PushCrypto.rawPoint(device.getPublic()), senderPublic), 32);
        byte[] prk2 = hmac(salt, ikm);
        Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
        aes.init(Cipher.DECRYPT_MODE, new SecretKeySpec(expand(prk2,
                        "Content-Encoding: aes128gcm\0".getBytes(StandardCharsets.UTF_8), 16), "AES"),
                new GCMParameterSpec(128, expand(prk2, "Content-Encoding: nonce\0".getBytes(StandardCharsets.UTF_8), 12)));
        aes.updateAAD("Content-Encoding: aes128gcm\0".getBytes(StandardCharsets.UTF_8));
        return aes.doFinal(sealed);
    }

    private static byte[] hmac(byte[] salt, byte[] message) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(salt, "HmacSHA256"));
        return mac.doFinal(message);
    }

    private static byte[] expand(byte[] prk, byte[] info, int length) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(prk, "HmacSHA256"));
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        byte[] previous = new byte[0];
        for (int counter = 1; out.size() < length; counter++) {
            mac.reset();
            mac.update(previous);
            mac.update(info);
            mac.update((byte) counter);
            previous = mac.doFinal();
            out.write(previous, 0, Math.min(previous.length, length - out.size()));
        }
        return out.toByteArray();
    }

    private static byte[] concat(byte[]... parts) {
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        for (byte[] part : parts) {
            out.writeBytes(part);
        }
        return out.toByteArray();
    }
}
