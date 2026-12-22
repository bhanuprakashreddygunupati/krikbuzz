package com.krikbuzz.match;

/** A ball cannot be bowled because the match is at a break or has finished. */
public class MatchNotInPlayException extends IllegalStateException {

    private static final long serialVersionUID = 1L;

    public MatchNotInPlayException(Match match) {
        super("Match %s is not in play: %s".formatted(match.getId(), match.getStatus()));
    }
}
