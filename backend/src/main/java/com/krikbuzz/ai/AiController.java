package com.krikbuzz.ai;

import com.krikbuzz.ai.CommentaryService.CommentaryView;
import com.krikbuzz.ai.InningsSummaryService.SummaryView;
import com.krikbuzz.auth.CurrentUser;
import com.krikbuzz.common.ApiException;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.MatchRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/matches/{matchId}")
public class AiController {

    private static final Limit MAX_COMMENTARY = Limit.of(1000);

    private final AskService asking;
    private final CommentaryRepository commentary;
    private final InningsSummaryService summaries;
    private final MatchRepository matches;

    public AiController(AskService asking, CommentaryRepository commentary, InningsSummaryService summaries,
            MatchRepository matches) {
        this.asking = asking;
        this.commentary = commentary;
        this.summaries = summaries;
        this.matches = matches;
    }

    public record AskRequest(
            @NotBlank(message = "Type a question first")
            @Size(max = 200, message = "Keep your question under 200 characters") String question) {
    }

    public record CommentaryList(List<CommentaryView> commentary) {
    }

    public record SummaryList(List<SummaryView> summaries) {
    }

    @PostMapping("/ask")
    public AskService.Answer ask(@PathVariable String matchId, @Valid @RequestBody AskRequest request,
            @AuthenticationPrincipal CurrentUser fan) {
        return asking.ask(fan, matchId, request.question());
    }

    /** Commentary for the balls after {@code since}, oldest first. */
    @GetMapping("/commentary")
    public CommentaryList commentary(@PathVariable String matchId,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "'since' cannot be negative") long since) {
        match(matchId);
        return new CommentaryList(commentary
                .findByMatchIdAndBallSeqGreaterThanOrderByBallSeqAsc(matchId, since, MAX_COMMENTARY).stream()
                .map(CommentaryView::of).toList());
    }

    @GetMapping("/summaries")
    public SummaryList summaries(@PathVariable String matchId) {
        return new SummaryList(summaries.of(match(matchId)));
    }

    private Match match(String matchId) {
        return matches.findById(matchId).orElseThrow(() -> ApiException.matchNotFound(matchId));
    }
}
