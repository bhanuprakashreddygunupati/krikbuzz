package com.krikbuzz.match;

public enum DismissalType {
    BOWLED(true),
    CAUGHT(true),
    LBW(true),
    STUMPED(true),
    HIT_WICKET(true),
    RUN_OUT(false);

    private final boolean creditedToBowler;

    DismissalType(boolean creditedToBowler) {
        this.creditedToBowler = creditedToBowler;
    }

    public boolean creditedToBowler() {
        return creditedToBowler;
    }

    /**
     * Whether the Laws and the T20 free-hit condition allow this dismissal.
     *
     * <ul>
     *   <li>No-ball or free hit: run out only. That still holds when the free hit itself is called wide.</li>
     *   <li>Wide: run out, stumped or hit wicket.</li>
     *   <li>Any other ball: every dismissal is possible.</li>
     * </ul>
     */
    public boolean possibleOn(DeliveryType delivery, boolean freeHit) {
        if (this == RUN_OUT) {
            return true;
        }
        if (freeHit || delivery == DeliveryType.NO_BALL) {
            return false;
        }
        return delivery == DeliveryType.LEGAL || this == STUMPED || this == HIT_WICKET;
    }
}
