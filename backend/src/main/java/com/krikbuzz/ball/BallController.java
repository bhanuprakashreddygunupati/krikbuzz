package com.krikbuzz.ball;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/matches/{matchId}/balls")
public class BallController {

    private final BallReplay replay;

    public BallController(BallReplay replay) {
        this.replay = replay;
    }

    public record BallsResponse(List<BallEvent> balls) {
    }

    /**
     * Ball replay: every ball after {@code since}, in order. The body is exactly {@code {"balls": [...]}}. The headers
     * tell a client that was away for a long time whether to ask again from the last ball it received.
     */
    @GetMapping
    public ResponseEntity<BallsResponse> replay(
            @PathVariable String matchId,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "'since' cannot be negative") long since,
            @RequestParam(defaultValue = "1000")
            @Min(value = 1, message = "'limit' must be at least 1")
            @Max(value = 1000, message = "'limit' cannot exceed 1000") int limit) {
        replay.requireMatch(matchId);
        long latest = replay.latestSeq(matchId);
        List<BallEvent> balls = replay.after(matchId, since, limit);
        boolean more = !balls.isEmpty() && balls.getLast().seq() < latest;
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header("X-Latest-Seq", Long.toString(latest))
                .header("X-Has-More", Boolean.toString(more))
                .body(new BallsResponse(balls));
    }
}
