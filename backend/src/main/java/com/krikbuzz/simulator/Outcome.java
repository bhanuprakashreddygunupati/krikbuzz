package com.krikbuzz.simulator;

/** A result the admin can ask for. {@code RANDOM} leaves it to the simulator. */
public enum Outcome {
    RANDOM,
    DOT,
    ONE,
    TWO,
    THREE,
    FOUR,
    SIX,
    BYE,
    LEG_BYE,
    WIDE,
    NO_BALL,
    WICKET,
    /** The batting side reviews an out decision and it is overturned. */
    REVIEW_WON,
    /** The batting side reviews an out decision and the umpire's call stands. */
    REVIEW_LOST
}
