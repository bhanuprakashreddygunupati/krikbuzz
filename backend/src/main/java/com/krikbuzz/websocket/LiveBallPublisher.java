package com.krikbuzz.websocket;

import com.krikbuzz.ball.Ball;
import com.krikbuzz.ball.BallEvent;
import com.krikbuzz.ball.BallPublisher;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** Serves this server's own clients directly and everyone else's through Redis. */
@Component
class LiveBallPublisher implements BallPublisher {

    private static final Logger log = LoggerFactory.getLogger(LiveBallPublisher.class);

    private final LiveFeed feed;
    private final RedisRelay relay;

    LiveBallPublisher(LiveFeed feed, RedisRelay relay) {
        this.feed = feed;
        this.relay = relay;
    }

    @Override
    public void publish(Ball ball) {
        try {
            BallEvent event = BallEvent.from(ball);
            relay.send(RedisRelay.BALLS, event);
            feed.accept(event);
        } catch (RuntimeException e) {
            log.error("Ball {} is stored but could not be published; the catch-up will deliver it", ball.id(), e);
        }
    }
}
