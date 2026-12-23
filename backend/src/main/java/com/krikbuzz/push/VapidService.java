package com.krikbuzz.push;

import java.security.KeyPair;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.util.Base64;
import org.springframework.stereotype.Service;

/** The one VAPID identity of this server, made on first use and stored so it survives restarts. */
@Service
public class VapidService {

    private final VapidKeysRepository keys;
    private volatile VapidKeys current;

    public VapidService(VapidKeysRepository keys) {
        this.keys = keys;
    }

    public synchronized ECPublicKey publicKey() {
        return (ECPublicKey) PushCrypto.publicKeyFrom(Base64.getDecoder().decode(identity().publicKey()));
    }

    public synchronized ECPrivateKey privateKey() {
        return (ECPrivateKey) PushCrypto.privateKeyFrom(Base64.getDecoder().decode(identity().privateKey()));
    }

    /** The {@code k=} value browsers get when they subscribe. */
    public String publicKeyUrl() {
        return PushCrypto.vapidPublicKey(publicKey());
    }

    private VapidKeys identity() {
        if (current == null) {
            current = keys.findById("vapid").orElseGet(this::create);
        }
        return current;
    }

    private VapidKeys create() {
        KeyPair pair = PushCrypto.generateKeys();
        return keys.save(VapidKeys.of(
                Base64.getEncoder().encodeToString(pair.getPublic().getEncoded()),
                Base64.getEncoder().encodeToString(pair.getPrivate().getEncoded())));
    }
}
