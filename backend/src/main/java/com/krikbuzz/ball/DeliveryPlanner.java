package com.krikbuzz.ball;

import com.krikbuzz.match.Delivery;
import com.krikbuzz.match.Match;

/** Decides what happens on the next ball, given the state of a match that is in play. */
@FunctionalInterface
public interface DeliveryPlanner {

    Delivery plan(Match match);
}
