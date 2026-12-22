package com.krikbuzz.config;

import com.krikbuzz.ai.Commentary;
import com.krikbuzz.auth.User;
import com.krikbuzz.ball.Ball;
import com.krikbuzz.chat.ChatMessage;
import com.krikbuzz.prediction.Prediction;
import jakarta.annotation.PostConstruct;
import java.time.Duration;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.Sort.Direction;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;

/** Creates the indexes the application relies on for correctness, not only for speed. */
@Configuration
public class MongoIndexes {

    private final MongoTemplate mongo;
    private final Duration history;

    public MongoIndexes(MongoTemplate mongo, KrikbuzzProperties properties) {
        this.mongo = mongo;
        this.history = properties.retention().history();
    }

    @PostConstruct
    void create() {
        // Gives every match one gapless, ordered ball sequence.
        mongo.indexOps(Ball.class).createIndex(
                new Index().on("matchId", Direction.ASC).on("seq", Direction.ASC).unique());
        mongo.indexOps(Ball.class).createIndex(new Index()
                .on("matchId", Direction.ASC).on("cycle", Direction.ASC)
                .on("innings", Direction.ASC).on("over", Direction.ASC));
        // One prediction per fan per over. The demo reuses its match id, so the game number is part of the key.
        mongo.indexOps(Prediction.class).createIndex(new Index()
                .on("matchId", Direction.ASC).on("userId", Direction.ASC).on("cycle", Direction.ASC)
                .on("innings", Direction.ASC).on("over", Direction.ASC).unique());
        mongo.indexOps(Prediction.class).createIndex(new Index()
                .on("matchId", Direction.ASC).on("status", Direction.ASC).on("cycle", Direction.ASC));
        mongo.indexOps(ChatMessage.class).createIndex(
                new Index().on("matchId", Direction.ASC).on("timestamp", Direction.DESC));
        mongo.indexOps(Commentary.class).createIndex(
                new Index().on("matchId", Direction.ASC).on("ballSeq", Direction.ASC).unique());
        mongo.indexOps(User.class).createIndex(new Index().on("email", Direction.ASC).unique());

        mongo.indexOps(Ball.class).createIndex(new Index().on("createdAt", Direction.ASC).expire(history));
        mongo.indexOps(Commentary.class).createIndex(new Index().on("createdAt", Direction.ASC).expire(history));
        mongo.indexOps(ChatMessage.class).createIndex(new Index().on("timestamp", Direction.ASC).expire(history));
    }
}
