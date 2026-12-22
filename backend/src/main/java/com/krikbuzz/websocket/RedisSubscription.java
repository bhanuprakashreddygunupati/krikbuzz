package com.krikbuzz.websocket;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.ball.BallEvent;
import com.krikbuzz.config.KrikbuzzProperties;
import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Receives what the other servers publish. It keeps trying in the background, so the site starts without Redis too. */
@Component
class RedisSubscription implements MessageListener {

    private static final Logger log = LoggerFactory.getLogger(RedisSubscription.class);

    private final RedisConnectionFactory connections;
    private final TaskExecutor receiver;
    private final ObjectMapper json;
    private final LiveFeed feed;
    private final LiveMessages messages;
    private final boolean enabled;
    private RedisMessageListenerContainer container;
    private boolean warned;

    RedisSubscription(RedisConnectionFactory connections, @Qualifier("redisReceiver") TaskExecutor receiver,
            ObjectMapper json, LiveFeed feed, LiveMessages messages, KrikbuzzProperties properties) {
        this.connections = connections;
        this.receiver = receiver;
        this.json = json;
        this.feed = feed;
        this.messages = messages;
        this.enabled = properties.realtime().redis();
    }

    /** Once subscribed, the container restores a lost connection by itself. */
    @Scheduled(fixedDelay = 3_000)
    synchronized void subscribe() {
        if (!enabled || container != null) {
            return;
        }
        RedisMessageListenerContainer candidate = new RedisMessageListenerContainer();
        candidate.setConnectionFactory(connections);
        candidate.setTaskExecutor(receiver);
        candidate.setRecoveryInterval(2_000);
        candidate.addMessageListener(this,
                List.of(new ChannelTopic(RedisRelay.BALLS), new ChannelTopic(RedisRelay.MESSAGES)));
        try {
            candidate.afterPropertiesSet();
            candidate.start();
            container = candidate;
            log.info("Subscribed to events from other servers");
        } catch (RuntimeException e) {
            stop(candidate);
            if (!warned) {
                warned = true;
                log.warn("Redis is unavailable; this server works on its own until it returns. {}", e.getMessage());
            }
        }
    }

    @Override
    public void onMessage(Message message, byte[] pattern) {
        try {
            if (RedisRelay.BALLS.equals(new String(message.getChannel(), StandardCharsets.UTF_8))) {
                feed.accept(json.readValue(message.getBody(), BallEvent.class));
            } else {
                messages.receive(json.readValue(message.getBody(), LiveMessages.Envelope.class));
            }
        } catch (IOException | RuntimeException e) {
            log.error("Could not handle a message from another server", e);
        }
    }

    @PreDestroy
    synchronized void unsubscribe() {
        if (container != null) {
            stop(container);
        }
    }

    private static void stop(RedisMessageListenerContainer container) {
        try {
            container.destroy();
        } catch (Exception e) {
            log.debug("The Redis subscription did not stop cleanly: {}", e.getMessage());
        }
    }
}
