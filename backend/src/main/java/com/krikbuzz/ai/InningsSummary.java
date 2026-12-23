package com.krikbuzz.ai;

import com.krikbuzz.ai.Commentary.Source;
import java.time.Instant;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/** {@code text} is the prose report; {@code highlights} is the three-point pick of the innings. */
@Document("summaries")
public record InningsSummary(@Id String id, String matchId, int cycle, int innings, String text,
        List<String> highlights, Source status, Instant createdAt) {

    static String idOf(String matchId, int cycle, int innings) {
        return "%s:%d:%d".formatted(matchId, cycle, innings);
    }
}
