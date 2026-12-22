package com.krikbuzz.ai;

import com.krikbuzz.ai.Commentary.Source;
import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("summaries")
public record InningsSummary(@Id String id, String matchId, int cycle, int innings, String text, Source status,
        Instant createdAt) {

    static String idOf(String matchId, int cycle, int innings) {
        return "%s:%d:%d".formatted(matchId, cycle, innings);
    }
}
