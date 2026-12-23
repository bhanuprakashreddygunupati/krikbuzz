package com.krikbuzz.common;

import com.krikbuzz.ai.Llm;
import com.krikbuzz.config.KrikbuzzProperties;
import java.util.Map;
import org.bson.Document;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * {@code GET /api/health} answers the published contract exactly: {@code {"status":"ok"}} when the server can serve
 * fans. Only a lost database makes it unhealthy; without Redis or AI the live score still works. The component checks
 * are at {@code /api/health/details} for operators.
 */
@RestController
public class HealthController {

    private final MongoTemplate mongo;
    private final StringRedisTemplate redis;
    private final Llm llm;
    private final boolean usesRedis;

    public HealthController(MongoTemplate mongo, StringRedisTemplate redis, Llm llm, KrikbuzzProperties properties) {
        this.mongo = mongo;
        this.redis = redis;
        this.llm = llm;
        this.usesRedis = properties.realtime().redis();
    }

    public record Details(String status, String mongo, String redis, String ai) {
    }

    @GetMapping("/api/health")
    public ResponseEntity<Map<String, String>> health() {
        boolean database = succeeds(() -> mongo.executeCommand(new Document("ping", 1)));
        return ResponseEntity.status(database ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("status", database ? "ok" : "DOWN"));
    }

    @GetMapping("/api/health/details")
    public ResponseEntity<Details> details() {
        boolean database = succeeds(() -> mongo.executeCommand(new Document("ping", 1)));
        String cache = !usesRedis ? "OFF"
                : succeeds(() -> redis.execute((RedisCallback<String>) RedisConnection::ping)) ? "UP" : "DOWN";
        return ResponseEntity.status(database ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
                .body(new Details(database ? "ok" : "DOWN", database ? "UP" : "DOWN", cache,
                        llm.isEnabled() ? "ON" : "OFF"));
    }

    private static boolean succeeds(Runnable check) {
        try {
            check.run();
            return true;
        } catch (RuntimeException e) {
            return false;
        }
    }
}
