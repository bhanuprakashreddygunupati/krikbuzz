package com.krikbuzz.notification;

import com.krikbuzz.match.MatchViews;
import com.krikbuzz.match.PlayResumed;
import com.krikbuzz.prediction.Bucket;
import com.krikbuzz.prediction.OversSettled;
import com.krikbuzz.websocket.LiveMessages;
import com.krikbuzz.websocket.LiveMessages.Topic;
import java.util.Map;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Tells everyone watching about changes that are not balls. Each notice carries all that a client needs, so thousands
 * of clients do not all come back with the same request at the same moment.
 */
@Component
public class MatchNotifications {

    private final LiveMessages live;

    public MatchNotifications(LiveMessages live) {
        this.live = live;
    }

    record PlayResumedNotice(String type, MatchViews.Detail match) {
    }

    /** @param points what each range earned, so a client can work out its own result */
    record OverSettledNotice(String type, int cycle, int innings, int over, int runs, Map<Bucket, Integer> points) {
    }

    @EventListener
    void on(PlayResumed resumed) {
        live.toMatch(resumed.match().getId(), Topic.STATE,
                new PlayResumedNotice("play-resumed", MatchViews.Detail.of(resumed.match())));
    }

    @EventListener
    void on(OversSettled settled) {
        settled.overs().forEach(over -> live.toMatch(settled.matchId(), Topic.STATE,
                new OverSettledNotice("over-settled", over.cycle(), over.innings(), over.over(), over.runs(),
                        Bucket.pointsForEach(over.runs()))));
    }
}
