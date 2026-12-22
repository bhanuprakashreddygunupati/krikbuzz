package com.krikbuzz.match;

import com.krikbuzz.common.ApiException;
import java.time.Duration;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/matches")
public class MatchController {

    /** A one-second-old snapshot is harmless, because clients replay from its lastSeq. A CDN can absorb a rush. */
    private static final CacheControl ONE_SECOND = CacheControl.maxAge(Duration.ofSeconds(1)).cachePublic();

    private final MatchRepository matches;

    public MatchController(MatchRepository matches) {
        this.matches = matches;
    }

    @GetMapping
    public ResponseEntity<MatchViews.MatchList> list() {
        return ResponseEntity.ok().cacheControl(ONE_SECOND).body(new MatchViews.MatchList(
                matches.findAll().stream().map(MatchViews.Summary::of).toList()));
    }

    @GetMapping("/{matchId}")
    public ResponseEntity<MatchViews.Detail> detail(@PathVariable String matchId) {
        Match match = matches.findById(matchId).orElseThrow(() -> ApiException.matchNotFound(matchId));
        return ResponseEntity.ok().cacheControl(ONE_SECOND).body(MatchViews.Detail.of(match));
    }
}
