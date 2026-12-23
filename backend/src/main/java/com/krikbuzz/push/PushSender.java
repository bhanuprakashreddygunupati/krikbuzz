package com.krikbuzz.push;

/** Delivers one encrypted payload to one subscription; the push service may be anywhere. */
public interface PushSender {

    void send(PushSubscription subscription, byte[] body);
}
