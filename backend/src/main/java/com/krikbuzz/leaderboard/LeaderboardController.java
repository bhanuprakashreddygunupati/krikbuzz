package com.krikbuzz.leaderboard;

import com.krikbuzz.auth.CurrentUser;
import com.krikbuzz.common.ApiException;
import com.krikbuzz.match.MatchRepository;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class LeaderboardController {

    private final LeaderboardService leaderboard;
    private final MatchRepository matches;

    public LeaderboardController(LeaderboardService leaderboard, MatchRepository matches) {
        this.leaderboard = leaderboard;
        this.matches = matches;
    }

    @GetMapping("/api/matches/{matchId}/leaderboard")
    public Leaderboard leaderboard(@PathVariable String matchId, @AuthenticationPrincipal CurrentUser fan) {
        if (!matches.existsById(matchId)) {
            throw ApiException.matchNotFound(matchId);
        }
        return new Leaderboard(leaderboard.top(matchId),
                fan == null ? null : leaderboard.of(matchId, fan.id()).orElse(null));
    }
}
