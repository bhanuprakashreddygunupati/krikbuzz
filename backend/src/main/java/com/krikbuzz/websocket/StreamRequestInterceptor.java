package com.krikbuzz.websocket;

import com.krikbuzz.match.MatchRepository;
import java.util.Map;
import java.util.OptionalLong;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.util.MultiValueMap;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;
import org.springframework.web.util.UriComponentsBuilder;

/** Reads the query string and refuses the handshake when it cannot be served. */
@Component
class StreamRequestInterceptor implements HandshakeInterceptor {

    private final MatchRepository matches;

    StreamRequestInterceptor(MatchRepository matches) {
        this.matches = matches;
    }

    @Override
    public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler handler,
            Map<String, Object> attributes) {
        MultiValueMap<String, String> query = UriComponentsBuilder.fromUri(request.getURI()).build().getQueryParams();
        String matchId = query.getFirst("matchId");
        if (matchId == null) {
            return true;
        }
        if (!matches.existsById(matchId)) {
            response.setStatusCode(HttpStatus.NOT_FOUND);
            return false;
        }
        String since = query.getFirst("since");
        try {
            attributes.put(StreamRequest.ATTRIBUTE, new StreamRequest(matchId, parse(since)));
            return true;
        } catch (NumberFormatException e) {
            response.setStatusCode(HttpStatus.BAD_REQUEST);
            return false;
        }
    }

    static OptionalLong parse(String since) {
        return since == null || since.isBlank()
                ? OptionalLong.empty()
                : OptionalLong.of(Math.max(0, Long.parseLong(since)));
    }

    @Override
    public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler handler,
            Exception exception) {
        // Nothing to clean up.
    }
}
