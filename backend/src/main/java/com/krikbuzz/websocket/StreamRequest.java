package com.krikbuzz.websocket;

import java.util.OptionalLong;

/**
 * What a client asked for in {@code /ws?matchId=demo&since=0}.
 *
 * @param since last ball the client has seen; empty when it only wants what happens from now on
 */
record StreamRequest(String matchId, OptionalLong since) {

    static final String ATTRIBUTE = "streamRequest";
}
