package com.krikbuzz.websocket;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.config.KrikbuzzProperties;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * Publishes to the other servers through Redis, in the background. Callers never wait for Redis, and never notice when
 * it is down: their own clients have been served directly, and the other servers find missed balls in MongoDB.
 */
@Component
class RedisRelay {

    static final String BALLS = "krikbuzz:balls";
    static final String MESSAGES = "krikbuzz:messages";

    private static final Logger log = LoggerFactory.getLogger(RedisRelay.class);

    private final StringRedisTemplate redis;
    private final ObjectMapper json;
    private final TaskExecutor sender;
    private final boolean enabled;
    private final AtomicBoolean failing = new AtomicBoolean();

    RedisRelay(StringRedisTemplate redis, ObjectMapper json, @Qualifier("redisSender") TaskExecutor sender,
            KrikbuzzProperties properties) {
        this.redis = redis;
        this.json = json;
        this.sender = sender;
        this.enabled = properties.realtime().redis();
    }

    void send(String channel, Object message) {
        if (!enabled) {
            return;
        }
        try {
            String body = json.writeValueAsString(message);
            sender.execute(() -> publish(channel, body));
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Cannot be written as JSON: " + message, e);
        } catch (TaskRejectedException e) {
            log.warn("Too many messages are waiting for Redis; dropped one for {}", channel);
        }
    }

    private void publish(String channel, String body) {
        try {
            redis.convertAndSend(channel, body);
            if (failing.compareAndSet(true, false)) {
                log.info("Redis is back; events reach the other servers at once again");
            }
        } catch (DataAccessException e) {
            if (failing.compareAndSet(false, true)) {
                log.warn("Redis is unavailable; other servers will pick up new balls from MongoDB. {}",
                        e.getMessage());
            }
        }
    }
}
