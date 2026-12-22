package com.krikbuzz.ai;

import java.time.Duration;
import java.util.Map;

/**
 * A language model, as the rest of the application sees it. Calls never throw. Every caller has to cope with
 * {@link Reply.Unavailable}, because the model is an optional extra.
 */
public interface Llm {

    /** False when no provider is configured, so callers can skip the work of preparing a prompt. */
    boolean isEnabled();

    Reply ask(Prompt prompt);

    /** Fans are waiting for the answer to an URGENT request. BACKGROUND work leaves part of the budget for them. */
    enum Priority { URGENT, BACKGROUND }

    /** @param jsonSchema shape of the reply, or null for plain text */
    record Prompt(String instructions, String input, Duration timeout, Priority priority,
            Map<String, Object> jsonSchema) {

        static Prompt text(String instructions, String input, Duration timeout, Priority priority) {
            return new Prompt(instructions, input, timeout, priority, null);
        }
    }

    sealed interface Reply {

        record Text(String text) implements Reply {
        }

        /** The provider's own safety filter rejected the prompt or its reply. */
        record Refused(String reason) implements Reply {
        }

        /** Not configured, too slow, failing or over budget. */
        record Unavailable(String reason) implements Reply {
        }
    }
}
