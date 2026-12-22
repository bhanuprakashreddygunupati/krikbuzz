package com.krikbuzz.chat;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("chat")
public record ChatMessage(@Id String id, String matchId, String userId, String name, String text, Instant timestamp) {
}
