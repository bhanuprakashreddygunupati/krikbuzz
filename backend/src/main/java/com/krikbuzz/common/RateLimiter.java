package com.krikbuzz.common;

import com.krikbuzz.config.KrikbuzzProperties;
import java.time.Clock;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Sliding-window rate limiter: at most {@code limit} actions in any period of length {@code window}. Counts are kept
 * in Redis so that every server shares them. If Redis is unavailable each server counts on its own.
 */
@Component
public class RateLimiter {

    private static final Logger log = LoggerFactory.getLogger(RateLimiter.class);

    /** Returns 0 when the action is allowed, or else the number of milliseconds to wait. */
    private static final RedisScript<Long> SLIDING_WINDOW = new DefaultRedisScript<>("""
            local limit, window, record = tonumber(ARGV[1]), tonumber(ARGV[2]), ARGV[3]
            local time = redis.call('TIME')
            local now = time[1] * 1000 + math.floor(time[2] / 1000)
            redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - window)
            if redis.call('ZCARD', KEYS[1]) >= limit then
              local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
              return math.max(1, oldest[2] + window - now)
            end
            if record ~= '' then
              redis.call('ZADD', KEYS[1], now, record)
              redis.call('PEXPIRE', KEYS[1], window)
            end
            return 0
            """, Long.class);

    private final StringRedisTemplate redis;
    private final boolean shared;
    private final Clock clock;
    private final Map<String, Local> local = new ConcurrentHashMap<>();

    /** @param uses times of recent actions, oldest first */
    private record Local(Deque<Long> uses, long window) {
    }

    public RateLimiter(StringRedisTemplate redis, KrikbuzzProperties properties, Clock clock) {
        this.redis = redis;
        this.shared = properties.realtime().redis();
        this.clock = clock;
    }

    /** Counts one action. Returns how long to wait if the limit was already reached, and then nothing is counted. */
    public Optional<Duration> acquire(String key, int limit, Duration window) {
        return waitTime(key, limit, window, true);
    }

    /** Like {@link #acquire}, but only looks and never counts. */
    public Optional<Duration> check(String key, int limit, Duration window) {
        return waitTime(key, limit, window, false);
    }

    private Optional<Duration> waitTime(String key, int limit, Duration window, boolean record) {
        long wait = askRedis(key, limit, window, record)
                .orElseGet(() -> askLocally(key, limit, window.toMillis(), record));
        return wait == 0 ? Optional.empty() : Optional.of(Duration.ofMillis(wait));
    }

    private Optional<Long> askRedis(String key, int limit, Duration window, boolean record) {
        if (!shared) {
            return Optional.empty();
        }
        try {
            return Optional.of(redis.execute(SLIDING_WINDOW, List.of("krikbuzz:rate:" + key),
                    Integer.toString(limit), Long.toString(window.toMillis()),
                    record ? UUID.randomUUID().toString() : ""));
        } catch (DataAccessException e) {
            log.warn("Redis is unavailable; limiting '{}' on this server only", key);
            return Optional.empty();
        }
    }

    private long askLocally(String key, int limit, long window, boolean record) {
        long now = clock.millis();
        long[] wait = {0};
        local.compute(key, (k, existing) -> {
            Local bucket = existing == null ? new Local(new ArrayDeque<>(), window) : existing;
            forgetOld(bucket, now);
            if (bucket.uses().size() >= limit) {
                wait[0] = Math.max(1, bucket.uses().getFirst() + window - now);
            } else if (record) {
                bucket.uses().addLast(now);
            }
            return bucket.uses().isEmpty() ? null : bucket;
        });
        return wait[0];
    }

    @Scheduled(fixedDelay = 60_000)
    void forgetIdleKeys() {
        long now = clock.millis();
        for (String key : local.keySet()) {
            local.computeIfPresent(key, (k, bucket) -> {
                forgetOld(bucket, now);
                return bucket.uses().isEmpty() ? null : bucket;
            });
        }
    }

    private static void forgetOld(Local bucket, long now) {
        while (!bucket.uses().isEmpty() && bucket.uses().getFirst() <= now - bucket.window()) {
            bucket.uses().removeFirst();
        }
    }
}
