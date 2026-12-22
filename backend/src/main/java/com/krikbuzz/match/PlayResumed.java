package com.krikbuzz.match;

/** Raised when an innings begins, either after the innings break or as the start of a new game. */
public record PlayResumed(Match match) {
}
