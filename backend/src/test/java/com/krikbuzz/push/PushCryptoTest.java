package com.krikbuzz.push;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.Signature;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECPoint;
import java.security.spec.ECPublicKeySpec;
import java.security.KeyFactory;
import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;

/** Proves the push body by taking it apart the way a browser would. */
class PushCryptoTest {

    private static final byte[] PRK_INFO = "WebPush: info".getBytes(StandardCharsets.UTF_8);
    private static final byte[] CEK_INFO =
            "Content-Encoding: aes128gcm\0".getBytes(StandardCharsets.UTF_8);
    private static final byte[] NONCE_INFO =
            "Content-Encoding: nonce\0".getBytes(StandardCharsets.UTF_8);

    @Test
    void aBrowserCanOpenWhatWeSend() throws Exception {
        KeyPair receiver = PushCrypto.generateKeys();
        byte[] receiverPublic = PushCrypto.rawPoint(receiver.getPublic());
        byte[] auth = new byte[16];
        java.util.Arrays.fill(auth, (byte) 7);
        byte[] payload = "{\"title\":\"WICKET!\"}".getBytes(StandardCharsets.UTF_8);

        byte[] body = PushCrypto.encrypt(payload, receiverPublic, auth);

        ByteBuffer frame = ByteBuffer.wrap(body);
        byte[] salt = new byte[16];
        frame.get(salt);
        assertThat(frame.getInt()).isEqualTo(4096);
        assertThat(frame.get()).isEqualTo((byte) 65);
        byte[] senderPublic = new byte[65];
        frame.get(senderPublic);
        byte[] sealed = new byte[frame.remaining()];
        frame.get(sealed);

        KeyAgreement agreement = KeyAgreement.getInstance("ECDH");
        agreement.init(receiver.getPrivate());
        agreement.doPhase(KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(
                new ECPoint(new java.math.BigInteger(1, java.util.Arrays.copyOfRange(senderPublic, 1, 33)),
                        new java.math.BigInteger(1, java.util.Arrays.copyOfRange(senderPublic, 33, 65))),
                ((ECPublicKey) receiver.getPublic()).getParams())), true);
        byte[] shared = agreement.generateSecret();

        byte[] prk = hmac(auth, shared);
        byte[] ikm = expand(prk, concat(PRK_INFO, new byte[] {0}, receiverPublic, senderPublic), 32);
        byte[] prk2 = hmac(salt, ikm);
        byte[] cek = expand(prk2, CEK_INFO, 16);
        byte[] nonce = expand(prk2, NONCE_INFO, 12);

        Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
        aes.init(Cipher.DECRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
        aes.updateAAD(CEK_INFO);

        assertThat(aes.doFinal(sealed)).isEqualTo(payload);
    }

    @Test
    void theVapidSignatureChecksOut() throws Exception {
        KeyPair vapid = PushCrypto.generateKeys();
        byte[] input = "header.payload".getBytes(StandardCharsets.US_ASCII);

        byte[] jose = PushCrypto.signJwt(input, vapid.getPrivate());

        assertThat(jose).hasSize(64);
        Signature verifier = Signature.getInstance("SHA256withECDSA");
        verifier.initVerify(vapid.getPublic());
        verifier.update(input);
        assertThat(verifier.verify(joseToDer(jose))).isTrue();
    }

    @Test
    void thePublicKeyPointIsWhatBrowsersExpect() {
        KeyPair vapid = PushCrypto.generateKeys();
        byte[] point = PushCrypto.unbase64url(PushCrypto.vapidPublicKey((ECPublicKey) vapid.getPublic()));

        assertThat(point).hasSize(65);
        assertThat(point[0]).isEqualTo((byte) 4);
    }

    private static byte[] joseToDer(byte[] jose) {
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        out.write(0x30);
        out.write(0);
        for (int half = 0; half < 2; half++) {
            int from = half * 32;
            int start = from;
            while (start < from + 32 && jose[start] == 0) {
                start++;
            }
            int length = from + 32 - start;
            boolean padded = length == 0 || (jose[start] & 0x80) != 0;
            out.write(0x02);
            out.write(length + (padded ? 1 : 0));
            if (padded) {
                out.write(0);
            }
            out.write(jose, start, length);
        }
        byte[] der = out.toByteArray();
        der[1] = (byte) (der.length - 2);
        return der;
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
