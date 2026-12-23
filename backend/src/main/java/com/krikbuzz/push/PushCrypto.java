package com.krikbuzz.push;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.NoSuchAlgorithmException;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;
import java.util.HexFormat;
import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * The wire cryptography of Web Push: RFC 8291 ({@code aes128gcm} payload encryption) and RFC 8292 (VAPID signatures),
 * using nothing but the JDK. The unit test decrypts again with the receiver's key to prove the construction.
 */
final class PushCrypto {

    private static final byte[] PRK_INFO = "WebPush: info".getBytes(StandardCharsets.UTF_8);
    private static final byte[] CEK_INFO =
            concat("Content-Encoding: aes128gcm".getBytes(StandardCharsets.UTF_8), new byte[] {0});
    private static final byte[] NONCE_INFO =
            concat("Content-Encoding: nonce".getBytes(StandardCharsets.UTF_8), new byte[] {0});
    private static final int RECORD_SIZE = 4096;

    private PushCrypto() {
    }

    static KeyPair generateKeys() {
        try {
            KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
            generator.initialize(new ECGenParameterSpec("secp256r1"));
            return generator.generateKeyPair();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("This Java cannot generate EC keys", e);
        }
    }

    static PublicKey publicKeyFrom(byte[] x509) {
        try {
            return KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(x509));
        } catch (GeneralSecurityException e) {
            throw new IllegalArgumentException("Not an EC public key", e);
        }
    }

    static PrivateKey privateKeyFrom(byte[] pkcs8) {
        try {
            return KeyFactory.getInstance("EC").generatePrivate(new PKCS8EncodedKeySpec(pkcs8));
        } catch (GeneralSecurityException e) {
            throw new IllegalArgumentException("Not an EC private key", e);
        }
    }

    /** A browser's {@code p256dh} arrives as a raw uncompressed point; this makes a key out of it. */
    static PublicKey rawPointToKey(byte[] point) {
        if (point.length != 65 || point[0] != 4) {
            throw new IllegalArgumentException("Not an uncompressed P-256 point");
        }
        try {
            java.security.spec.ECParameterSpec params = ((ECPublicKey) generateKeys().getPublic()).getParams();
            java.security.spec.ECPoint w = new java.security.spec.ECPoint(
                    new java.math.BigInteger(1, java.util.Arrays.copyOfRange(point, 1, 33)),
                    new java.math.BigInteger(1, java.util.Arrays.copyOfRange(point, 33, 65)));
            return KeyFactory.getInstance("EC").generatePublic(new java.security.spec.ECPublicKeySpec(w, params));
        } catch (GeneralSecurityException e) {
            throw new IllegalArgumentException("Not an EC point", e);
        }
    }

    /** The 65-byte uncompressed point a browser's {@code p256dh} key is given in. */
    static byte[] rawPoint(PublicKey key) {
        java.security.spec.ECPoint point = ((ECPublicKey) key).getW();
        byte[] out = new byte[65];
        out[0] = 4;
        put32(out, 1, point.getAffineX());
        put32(out, 33, point.getAffineY());
        return out;
    }

    private static void put32(byte[] out, int offset, java.math.BigInteger value) {
        byte[] raw = value.toByteArray();
        int take = Math.min(raw.length, 32);
        System.arraycopy(raw, raw.length - take, out, offset + 32 - take, take);
    }

    /** Encrypts {@code payload} for one subscription and returns the {@code aes128gcm} request body. */
    static byte[] encrypt(byte[] payload, byte[] receiverPublic, byte[] authSecret) {
        try {
            KeyPair sender = generateKeys();
            byte[] senderPublic = rawPoint(sender.getPublic());
            byte[] shared = sharedSecret(sender.getPrivate(), receiverPublic);

            byte[] prk = hkdfExtract(authSecret, shared);
            byte[] keyInfo = concat(PRK_INFO, new byte[] {0}, receiverPublic, senderPublic);
            byte[] ikm = hkdfExpand(prk, keyInfo, 32);

            byte[] salt = new byte[16];
            new java.security.SecureRandom().nextBytes(salt);
            byte[] prk2 = hkdfExtract(salt, ikm);
            byte[] cek = hkdfExpand(prk2, CEK_INFO, 16);
            byte[] nonce = hkdfExpand(prk2, NONCE_INFO, 12);

            Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
            aes.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
            aes.updateAAD(CEK_INFO);
            byte[] sealed = aes.doFinal(payload);

            ByteBuffer body = ByteBuffer.allocate(16 + 4 + 1 + 65 + sealed.length);
            body.put(salt);
            body.putInt(RECORD_SIZE);
            body.put((byte) 65);
            body.put(senderPublic);
            body.put(sealed);
            return body.array();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Cannot encrypt a push payload", e);
        }
    }

    /** The ES256 signature of a VAPID JWT, in JOSE's raw {@code R || S} form. */
    static byte[] signJwt(byte[] signingInput, PrivateKey key) {
        try {
            java.security.Signature signer = java.security.Signature.getInstance("SHA256withECDSA");
            signer.initSign(key);
            signer.update(signingInput);
            byte[] der = signer.sign();
            return derToJose(der);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Cannot sign a VAPID token", e);
        }
    }

    /** The base64url {@code k=} parameter: the uncompressed public point. */
    static String vapidPublicKey(ECPublicKey key) {
        return base64url(rawPoint(key));
    }

    static String base64url(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static byte[] unbase64url(String text) {
        return Base64.getUrlDecoder().decode(text);
    }

    static String hex(byte[] bytes) {
        return HexFormat.of().formatHex(bytes);
    }

    /** PKCS#7 padding is not involved: this converts DER's two INTEGERs to fixed-width JOSE. */
    private static byte[] derToJose(byte[] der) {
        int rStart = 4;
        int rLength = der[3] & 0xff;
        if ((der[2] & 0xff) != 0x02 || (der[rStart + rLength] & 0xff) != 0x02) {
            throw new IllegalStateException("Not a DER ECDSA signature");
        }
        int sStart = rStart + rLength + 2;
        int sLength = der[sStart - 1] & 0xff;
        byte[] jose = new byte[64];
        put(jose, der, rStart, rLength, 0);
        put(jose, der, sStart, sLength, 32);
        return jose;
    }

    private static void put(byte[] target, byte[] source, int from, int length, int offset) {
        int take = Math.min(length, 32);
        int skip = length - take; // leading zeroes in the DER integer
        System.arraycopy(source, from + skip, target, offset + 32 - take, take);
    }

    private static byte[] sharedSecret(PrivateKey mine, byte[] theirs) throws GeneralSecurityException {
        KeyAgreement agreement = KeyAgreement.getInstance("ECDH");
        agreement.init(mine);
        agreement.doPhase(rawPointToKey(theirs), true);
        return agreement.generateSecret();
    }

    private static byte[] hkdfExtract(byte[] salt, byte[] ikm) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(salt, "HmacSHA256"));
            return mac.doFinal(ikm);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HmacSHA256 is missing", e);
        }
    }

    private static byte[] hkdfExpand(byte[] prk, byte[] info, int length) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(prk, "HmacSHA256"));
            byte[] out = new byte[length];
            byte[] previous = new byte[0];
            int filled = 0;
            for (int counter = 1; filled < length; counter++) {
                mac.reset();
                mac.update(previous);
                mac.update(info);
                mac.update((byte) counter);
                previous = mac.doFinal();
                int take = Math.min(previous.length, length - filled);
                System.arraycopy(previous, 0, out, filled, take);
                filled += take;
            }
            return out;
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HmacSHA256 is missing", e);
        }
    }

    private static byte[] concat(byte[]... parts) {
        int size = 0;
        for (byte[] part : parts) {
            size += part.length;
        }
        byte[] joined = new byte[size];
        int at = 0;
        for (byte[] part : parts) {
            System.arraycopy(part, 0, joined, at, part.length);
            at += part.length;
        }
        return joined;
    }
}
