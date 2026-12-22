package com.krikbuzz.ai;

import com.krikbuzz.ai.Commentary.Source;
import com.krikbuzz.ai.Llm.Priority;
import com.krikbuzz.ai.Llm.Prompt;
import com.krikbuzz.ai.Llm.Reply;
import com.krikbuzz.ball.Ball;
import com.krikbuzz.ball.BallCommitted;
import com.krikbuzz.config.KrikbuzzProperties;
import com.krikbuzz.match.BatterLine;
import com.krikbuzz.match.Innings;
import com.krikbuzz.match.LiveScore;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.Player;
import com.krikbuzz.websocket.LiveMessages;
import com.krikbuzz.websocket.LiveMessages.Topic;
import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.event.EventListener;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

/**
 * Writes one sentence for every ball, after the ball has been published and never in its way. The model is asked first.
 * If it is off, slow, busy or says something the scorecard does not back up, a built-in line takes its place.
 */
@Service
public class CommentaryService {

    private static final Logger log = LoggerFactory.getLogger(CommentaryService.class);
    private static final int MAX_LENGTH = 220;
    private static final String INSTRUCTIONS = """
            You are a lively cricket commentator on a live text feed.
            Write exactly one sentence of at most 25 words about the ball described in the facts.
            Use only the facts. Do not state any number, name or milestone that is not in them, and do not calculate.
            Reply with the sentence only: no quotation marks, no emoji, no ball number.""";

    private final Llm llm;
    private final CommentaryRepository commentary;
    private final LiveMessages live;
    private final Clock clock;
    private final Duration timeout;
    private final TaskExecutor aiWorker;
    private final TaskExecutor afterBall;

    public CommentaryService(Llm llm, CommentaryRepository commentary, LiveMessages live, Clock clock,
            KrikbuzzProperties properties, @Qualifier("aiWorker") TaskExecutor aiWorker,
            @Qualifier("afterBall") TaskExecutor afterBall) {
        this.llm = llm;
        this.commentary = commentary;
        this.live = live;
        this.clock = clock;
        this.timeout = properties.ai().timeout();
        this.aiWorker = aiWorker;
        this.afterBall = afterBall;
    }

    public record CommentaryView(long ballSeq, String text, Source status) {

        static CommentaryView of(Commentary line) {
            return new CommentaryView(line.ballSeq(), line.text(), line.status());
        }
    }

    @EventListener
    void on(BallCommitted committed) {
        if (llm.isEnabled()) {
            try {
                aiWorker.execute(() -> write(committed));
                return;
            } catch (TaskRejectedException e) {
                log.debug("The AI queue is full; ball {} gets a built-in line", committed.ball().seq());
            }
        }
        afterBall.execute(() -> publish(committed.ball(), builtIn(committed), Source.FALLBACK));
    }

    private void write(BallCommitted committed) {
        Match match = committed.match();
        List<String> facts = facts(committed);
        Reply reply = llm.ask(Prompt.text(INSTRUCTIONS, "Facts:\n- " + String.join("\n- ", facts), timeout,
                Priority.BACKGROUND));
        if (reply instanceof Reply.Text(String text)) {
            String line = text.replaceAll("\\s+", " ").replaceAll("^\"|\"$", "").strip();
            List<String> names = match.getTeams().stream()
                    .flatMap(team -> team.players().stream()).map(Player::surname).toList();
            if (line.length() <= MAX_LENGTH && FactCheck.passes(line, facts, names)) {
                publish(committed.ball(), line, Source.AI);
                return;
            }
            log.info("Rejected a commentary line that the scorecard does not support: {}", line);
        }
        publish(committed.ball(), builtIn(committed), Source.FALLBACK);
    }

    private void publish(Ball ball, String text, Source source) {
        Commentary line = new Commentary(ball.id(), ball.matchId(), ball.seq(), text, source, clock.instant());
        try {
            commentary.insert(line);
        } catch (DuplicateKeyException e) {
            return; // This ball already has its sentence.
        }
        live.toMatch(ball.matchId(), Topic.COMMENTARY, CommentaryView.of(line));
    }

    private static String builtIn(BallCommitted committed) {
        Ball ball = committed.ball();
        return BuiltInLines.describe(ball, strikerOf(committed), bowlerOf(committed), committed.inningsFinished());
    }

    private static List<String> facts(BallCommitted committed) {
        Match match = committed.match();
        Ball ball = committed.ball();
        LiveScore score = ball.score();
        BatterLine striker = strikerOf(committed);
        List<String> facts = new ArrayList<>();
        facts.add("What happened: " + ball.text());
        facts.add("%s are %d/%d after %s overs".formatted(match.team(score.battingTeamId()).name(), score.runs(),
                score.wickets(), score.overs()));
        facts.add("%s has %d off %d balls".formatted(striker.name(), striker.runs(), striker.balls()));
        if (score.bowler() != null) {
            facts.add("%s has %d for %d".formatted(score.bowler().name(), score.bowler().wickets(),
                    score.bowler().runs()));
        }
        String milestone = BuiltInLines.milestone(ball.delivery(), striker);
        if (milestone != null) {
            facts.add(milestone);
        }
        facts.add(score.summary());
        return facts;
    }

    private static BatterLine strikerOf(BallCommitted committed) {
        Innings innings = committed.match().getInnings().get(committed.ball().innings() - 1);
        return innings.batterLine(committed.ball().strikerId()).orElseThrow();
    }

    private static String bowlerOf(BallCommitted committed) {
        Match match = committed.match();
        return match.team(committed.ball().score().bowlingTeamId())
                .player(committed.ball().delivery().bowlerId()).name();
    }
}
