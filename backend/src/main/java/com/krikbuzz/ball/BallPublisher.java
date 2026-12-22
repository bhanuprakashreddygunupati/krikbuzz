package com.krikbuzz.ball;

/** Sends a committed ball to every connected fan. Implementations must return quickly and must not throw. */
public interface BallPublisher {

    void publish(Ball ball);
}
