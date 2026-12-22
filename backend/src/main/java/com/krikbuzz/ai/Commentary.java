package com.krikbuzz.ai;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/** One sentence about one ball. {@code ballSeq} is the ball's sequence number. */
@Document("commentary")
public record Commentary(@Id String id, String matchId, long ballSeq, String text, Source status, Instant createdAt) {

    /** Who wrote the text: the language model, or the built-in lines that stand in for it. */
    public enum Source { AI, FALLBACK }
}
