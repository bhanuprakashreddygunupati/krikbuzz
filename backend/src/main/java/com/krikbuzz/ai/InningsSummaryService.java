package com.krikbuzz.ai;

import com.krikbuzz.ai.Commentary.Source;
import com.krikbuzz.ai.Llm.Priority;
import com.krikbuzz.ai.Llm.Prompt;
import com.krikbuzz.ai.Llm.Reply;
import com.krikbuzz.ball.BallCommitted;
import com.krikbuzz.config.KrikbuzzProperties;
import com.krikbuzz.match.Innings;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.Player;
import com.krikbuzz.websocket.LiveMessages;
import com.krikbuzz.websocket.LiveMessages.Topic;
import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.event.EventListener;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

/** Sums up an innings when it ends. The facts come from the scorecard and the model only puts them into words. */
@Service
public class InningsSummaryService {

    private static final Logger log = LoggerFactory.getLogger(InningsSummaryService.class);
    private static final String INSTRUCTIONS = """
            You write short cricket reports. Sum up the innings described in the facts in two or three sentences, at
            most 60 words, for fans who missed it. Use only the facts. Do not state any number, name or milestone that
            is not in them, and do not calculate. Reply with plain text only.""";

    private final Llm llm;
    private final InningsSummaryRepository summaries;
    private final LiveMessages live;
    private final Clock clock;
    private final Duration timeout;
    private final TaskExecutor aiWorker;
    private final TaskExecutor afterBall;

    public InningsSummaryService(Llm llm, InningsSummaryRepository summaries, LiveMessages live, Clock clock,
            KrikbuzzProperties properties, @Qualifier("aiWorker") TaskExecutor aiWorker,
            @Qualifier("afterBall") TaskExecutor afterBall) {
        this.llm = llm;
        this.summaries = summaries;
        this.live = live;
        this.clock = clock;
        this.timeout = properties.ai().timeout();
        this.aiWorker = aiWorker;
        this.afterBall = afterBall;
    }

    public record SummaryView(int innings, String text, List<String> highlights, Source status) {

        static SummaryView of(InningsSummary summary) {
            return new SummaryView(summary.innings(), summary.text(), summary.highlights(), summary.status());
        }
    }

    record SummaryNotice(String type, int cycle, SummaryView summary) {
    }

    /** Summaries of the game being played now. */
    public List<SummaryView> of(Match match) {
        return summaries.findByMatchIdAndCycleOrderByInningsAsc(match.getId(), match.getCycle()).stream()
                .map(SummaryView::of).toList();
    }

    @EventListener
    void on(BallCommitted committed) {
        if (!committed.inningsFinished()) {
            return;
        }
        Match match = committed.match();
        Innings innings = match.getInnings().get(committed.ball().innings() - 1);
        try {
            (llm.isEnabled() ? aiWorker : afterBall).execute(() -> write(match, innings));
        } catch (TaskRejectedException e) {
            afterBall.execute(() -> publish(match, innings, builtIn(match, innings), Source.FALLBACK));
        }
    }

    private void write(Match match, Innings innings) {
        List<String> facts = facts(match, innings);
        Reply reply = llm.ask(Prompt.text(INSTRUCTIONS, "Facts:\n- " + String.join("\n- ", facts), timeout,
                Priority.URGENT));
        if (reply instanceof Reply.Text(String text)) {
            List<String> names = match.getTeams().stream()
                    .flatMap(team -> team.players().stream()).map(Player::surname).toList();
            if (FactCheck.passes(text, facts, names)) {
                publish(match, innings, text, Source.AI);
                return;
            }
            log.info("Rejected an innings summary that the scorecard does not support: {}", text);
        }
        publish(match, innings, builtIn(match, innings), Source.FALLBACK);
    }

    private void publish(Match match, Innings innings, String text, Source source) {
        InningsSummary summary = new InningsSummary(
                InningsSummary.idOf(match.getId(), match.getCycle(), innings.getNumber()),
                match.getId(), match.getCycle(), innings.getNumber(), text, highlights(match, innings), source,
                clock.instant());
        try {
            summaries.insert(summary);
        } catch (DuplicateKeyException e) {
            return;
        }
        live.toMatch(match.getId(), Topic.STATE,
                new SummaryNotice("innings-summary", match.getCycle(), SummaryView.of(summary)));
    }

    /** The three points of the innings: the total, the top scorer and the best bowler, in that order of fallbacks. */
    static List<String> highlights(Match match, Innings innings) {
        return facts(match, innings).stream().distinct().limit(3).toList();
    }

    private static String builtIn(Match match, Innings innings) {
        return highlights(match, innings).stream().map(fact -> fact + ".").collect(Collectors.joining(" "));
    }

    private static List<String> facts(Match match, Innings innings) {
        List<String> facts = new ArrayList<>();
        facts.add(MatchFacts.total(match, innings));
        MatchFacts.topScorer(List.of(innings)).ifPresent(facts::add);
        MatchFacts.bestBowler(List.of(innings)).ifPresent(facts::add);
        MatchFacts.biggestPartnership(innings).ifPresent(facts::add);
        facts.add(match.getCurrentScore().summary());
        return facts;
    }
}
