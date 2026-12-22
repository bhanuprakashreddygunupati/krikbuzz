package com.krikbuzz.chat;

import com.krikbuzz.ai.ChatModerator;
import com.krikbuzz.auth.CurrentUser;
import com.krikbuzz.common.ApiException;
import com.krikbuzz.common.RateLimiter;
import com.krikbuzz.config.KrikbuzzProperties;
import com.krikbuzz.match.MatchRepository;
import com.krikbuzz.websocket.LiveMessages;
import com.krikbuzz.websocket.LiveMessages.Topic;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class ChatService {

    private final ChatRepository messages;
    private final MatchRepository matches;
    private final ChatModerator moderator;
    private final RateLimiter limiter;
    private final LiveMessages live;
    private final Clock clock;
    private final KrikbuzzProperties.Chat limits;

    public ChatService(ChatRepository messages, MatchRepository matches, ChatModerator moderator, RateLimiter limiter,
            LiveMessages live, Clock clock, KrikbuzzProperties properties) {
        this.messages = messages;
        this.matches = matches;
        this.moderator = moderator;
        this.limiter = limiter;
        this.live = live;
        this.clock = clock;
        this.limits = properties.chat();
    }

    /** Checks, stores and broadcasts a message. Blocked messages count towards the rate limit as well. */
    public ChatMessage post(CurrentUser fan, String matchId, String text) {
        requireMatch(matchId);
        limiter.acquire("chat:" + fan.id(), limits.messages(), limits.window()).ifPresent(wait -> {
            throw ApiException.rateLimited("You are sending messages too quickly. Try again in %d seconds."
                    .formatted(Math.max(1, Math.ceilDiv(wait.toMillis(), 1000))), wait);
        });
        if (!moderator.allows(text)) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "MESSAGE_BLOCKED",
                    "This message was not posted because it looks abusive");
        }
        ChatMessage saved = messages.insert(new ChatMessage(null, matchId, fan.id(), fan.displayName(), text.strip(),
                clock.instant().truncatedTo(ChronoUnit.MILLIS)));
        live.toMatch(matchId, Topic.CHAT, saved);
        return saved;
    }

    /** The latest messages, oldest first. */
    public List<ChatMessage> latest(String matchId, int limit) {
        requireMatch(matchId);
        return messages.findByMatchIdOrderByTimestampDesc(matchId, Limit.of(limit)).reversed();
    }

    private void requireMatch(String matchId) {
        if (!matches.existsById(matchId)) {
            throw ApiException.matchNotFound(matchId);
        }
    }
}
