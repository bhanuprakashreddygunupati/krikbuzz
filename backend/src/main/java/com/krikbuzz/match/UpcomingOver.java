package com.krikbuzz.match;

/** An over that has not started yet. {@code over} is zero-based, as in ball events. */
public record UpcomingOver(int innings, int over) {
}
