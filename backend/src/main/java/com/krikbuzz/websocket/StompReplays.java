package com.krikbuzz.websocket;

import com.krikbuzz.ball.BallEvent;
import java.util.Map;
import java.util.OptionalLong;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageHandler;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.user.UserDestinationMessageHandler;
import org.springframework.messaging.support.ExecutorChannelInterceptor;
import org.springframework.stereotype.Component;

/**
 * Sends the missed balls when a client subscribes to {@code /user/queue/replay}. {@code since} and {@code matchId}
 * come from the connection address. Headers of the same names on the SUBSCRIBE frame take precedence.
 *
 * <p>It runs right after the broker has registered the subscription, so no replayed ball can be sent too early. A
 * client that subscribes to the live topic first cannot miss anything: every ball is in the replay, the topic or both.
 */
@Component
class StompReplays implements ExecutorChannelInterceptor {

    private static final Logger log = LoggerFactory.getLogger(StompReplays.class);

    static final String DESTINATION = "/user/queue/replay";

    private final Replays replays;
    private final ObjectProvider<SimpMessagingTemplate> messaging;
    private final TaskExecutor sender;

    StompReplays(Replays replays, ObjectProvider<SimpMessagingTemplate> messaging,
            @Qualifier("ballSender") TaskExecutor sender) {
        this.replays = replays;
        this.messaging = messaging;
        this.sender = sender;
    }

    @Override
    public void afterMessageHandled(Message<?> message, MessageChannel channel, MessageHandler handler, Exception e) {
        SimpMessageHeaderAccessor frame = SimpMessageHeaderAccessor.wrap(message);
        if (e == null
                && handler instanceof UserDestinationMessageHandler
                && frame.getMessageType() == SimpMessageType.SUBSCRIBE
                && DESTINATION.equals(frame.getDestination())) {
            StreamRequest request = requested(frame);
            if (request != null && request.since().isPresent()) {
                String sessionId = frame.getSessionId();
                sender.execute(() -> replay(sessionId, request.matchId(), request.since().getAsLong()));
            }
        }
    }

    private static StreamRequest requested(SimpMessageHeaderAccessor frame) {
        Map<String, Object> session = frame.getSessionAttributes();
        StreamRequest fromAddress = session == null ? null : (StreamRequest) session.get(StreamRequest.ATTRIBUTE);
        String matchId = frame.getFirstNativeHeader("matchId");
        if (matchId == null && fromAddress != null) {
            matchId = fromAddress.matchId();
        }
        if (matchId == null) {
            return null;
        }
        try {
            OptionalLong since = StreamRequestInterceptor.parse(frame.getFirstNativeHeader("since"));
            return new StreamRequest(matchId, since.isEmpty() && fromAddress != null ? fromAddress.since() : since);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private void replay(String sessionId, String matchId, long since) {
        SimpMessageHeaderAccessor toSession = SimpMessageHeaderAccessor.create(SimpMessageType.MESSAGE);
        toSession.setSessionId(sessionId);
        toSession.setLeaveMutable(true);
        try {
            replays.send(matchId, since, (BallEvent ball) -> messaging.getObject().convertAndSendToUser(
                    sessionId, "/queue/replay", ball, toSession.getMessageHeaders()));
        } catch (RuntimeException e) {
            log.warn("The replay for session {} failed: {}", sessionId, e.getMessage());
        }
    }
}
