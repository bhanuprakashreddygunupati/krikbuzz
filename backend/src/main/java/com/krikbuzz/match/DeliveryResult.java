package com.krikbuzz.match;

/**
 * Outcome of scoring one delivery.
 *
 * @param over zero-based over number
 * @param ball position in the over, from 1 to 6. A wide or no-ball has the same number as the legal ball that
 *             replaces it
 * @param strikerId the batter who faced the ball
 */
public record DeliveryResult(
        int innings,
        int over,
        int ball,
        String strikerId,
        Delivery delivery,
        WicketFall wicket,
        String text,
        LiveScore score,
        boolean overFinished,
        boolean inningsFinished,
        boolean matchFinished) {
}
