package com.krikbuzz.records;

import com.krikbuzz.records.RecordService.Analysis;
import com.krikbuzz.records.RecordService.Answer;
import com.krikbuzz.records.RecordService.Summary;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * The records of finished games, kept apart from the live score on purpose — this is the section the students of
 * the game and the curious come to, and every answer here is drawn from matches that were actually played.
 */
@RestController
@RequestMapping("/api/matches/{matchId}/records")
public class RecordController {

    private final RecordService records;

    public RecordController(RecordService records) {
        this.records = records;
    }

    /** Every game in the books, newest first, one line each. */
    @GetMapping
    public Map<String, List<Summary>> list(@PathVariable String matchId) {
        return Map.of("records", records.list(matchId));
    }

    /** One game in full: scorecards, commentary, names of the day, conditions, duels. */
    @GetMapping("/{recordId}")
    public MatchRecord full(@PathVariable String matchId, @PathVariable String recordId) {
        return records.full(matchId, recordId);
    }

    /** The analysis corner of one game: conditions, every duel, and what they add up to. */
    @GetMapping("/{recordId}/analysis")
    public Analysis analysis(@PathVariable String matchId, @PathVariable String recordId) {
        return records.analysis(matchId, recordId);
    }

    /** Ask the record a plain question — it answers only from what happened in the game. */
    @GetMapping("/{recordId}/ask")
    public Answer ask(@PathVariable String matchId, @PathVariable String recordId, @RequestParam String q) {
        if (q.isBlank()) {
            throw com.krikbuzz.common.ApiException.badRequest("QUESTION_EMPTY", "Ask the record a question in words.");
        }
        return records.ask(matchId, recordId, q);
    }
}
