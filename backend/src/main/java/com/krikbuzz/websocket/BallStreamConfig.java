package com.krikbuzz.websocket;

import com.krikbuzz.config.KrikbuzzProperties;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.server.support.OriginHandshakeInterceptor;
import org.springframework.web.socket.server.support.WebSocketHandlerMapping;
import org.springframework.web.socket.server.support.WebSocketHttpRequestHandler;

/**
 * Lets plain WebSocket clients use {@code /ws?matchId=demo&since=0} and get one JSON message per ball. A client that
 * offers a STOMP subprotocol, or that names no match, goes to the STOMP endpoint at the same address.
 */
@Configuration
class BallStreamConfig {

    @Bean
    HandlerMapping ballStreamMapping(BallStreamHandler handler, StreamRequestInterceptor streamRequests,
            KrikbuzzProperties properties) {
        OriginHandshakeInterceptor origins = new OriginHandshakeInterceptor();
        origins.setAllowedOriginPatterns(properties.realtime().allowedOrigins());
        WebSocketHttpRequestHandler endpoint = new WebSocketHttpRequestHandler(handler);
        endpoint.setHandshakeInterceptors(List.of(origins, streamRequests));

        WebSocketHandlerMapping mapping = new WebSocketHandlerMapping() {
            @Override
            protected Object getHandlerInternal(HttpServletRequest request) throws Exception {
                return wantsPlainStream(request) ? super.getHandlerInternal(request) : null;
            }
        };
        mapping.setUrlMap(Map.of(WebSocketConfig.PATH, endpoint));
        mapping.setOrder(-1); // Ahead of the STOMP endpoint.
        return mapping;
    }

    private static boolean wantsPlainStream(HttpServletRequest request) {
        String protocols = request.getHeader(WebSocketHttpHeaders.SEC_WEBSOCKET_PROTOCOL);
        boolean offersStomp = protocols != null && protocols.toLowerCase().contains("stomp");
        return !offersStomp && request.getParameter("matchId") != null;
    }
}
