package com.krikbuzz.websocket;

import com.krikbuzz.ball.BallEvent;

/** Receives every ball of a match exactly once and in order. Must hand the work over without blocking. */
interface BallSubscriber {

    void onBall(BallEvent ball);
}
