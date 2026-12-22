package com.krikbuzz.websocket;

import com.krikbuzz.auth.TokenService;
import com.krikbuzz.match.MatchRepository;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpHeaders;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.stereotype.Component;

/**
 * Checks every STOMP frame from a client.
 *
 * <ul>
 *   <li>CONNECT may carry a token, which ties the session to a user. Without one the client can still watch.</li>
 *   <li>SUBSCRIBE is limited to the published destinations.</li>
 *   <li>SEND is refused. The broker would pass it on to every subscriber, so a fan could forge a score.</li>
 * </ul>
 */
@Component
class StompGuard implements ChannelInterceptor {

    private static final Logger log = LoggerFactory.getLogger(StompGuard.class);
    private static final Pattern MATCH_TOPIC =
            Pattern.compile("/topic/matches/([\\w-]+)/(balls|commentary|chat|leaderboard|state)");

    private final TokenService tokens;
    private final MatchRepository matches;
    private final ObjectProvider<LiveFeed> feed;

    StompGuard(TokenService tokens, MatchRepository matches, ObjectProvider<LiveFeed> feed) {
        this.tokens = tokens;
        this.matches = matches;
        this.feed = feed;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor frame = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (frame == null || frame.getCommand() == null) {
            return message;
        }
        if (frame.getCommand() == StompCommand.CONNECT || frame.getCommand() == StompCommand.STOMP) {
            tokens.authenticate(frame.getFirstNativeHeader(HttpHeaders.AUTHORIZATION)).ifPresent(frame::setUser);
            return message;
        }
        if (frame.getCommand() == StompCommand.SUBSCRIBE) {
            return mayFollow(frame.getDestination()) ? message : refuse(frame);
        }
        return frame.getCommand() == StompCommand.SEND ? refuse(frame) : message;
    }

    private boolean mayFollow(String destination) {
        if (destination == null) {
            return false;
        }
        Matcher topic = MATCH_TOPIC.matcher(destination);
        if (!topic.matches()) {
            return StompReplays.DESTINATION.equals(destination);
        }
        if (!matches.existsById(topic.group(1))) {
            return false;
        }
        feed.getObject().follow(topic.group(1));
        return true;
    }

    private static Message<?> refuse(StompHeaderAccessor frame) {
        log.debug("Refused {} to {} from session {}", frame.getCommand(), frame.getDestination(),
                frame.getSessionId());
        return null;
    }
}
