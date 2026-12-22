package com.krikbuzz.websocket;

import com.krikbuzz.ball.BallEvent;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

/** Sends live balls to the STOMP clients of this server. */
@Component
class StompBroadcaster implements BallSubscriber {

    private final SimpMessagingTemplate messaging;

    StompBroadcaster(SimpMessagingTemplate messaging) {
        this.messaging = messaging;
    }

    @Override
    public void onBall(BallEvent ball) {
        messaging.convertAndSend("/topic/matches/" + ball.matchId() + "/balls", ball);
    }
}
