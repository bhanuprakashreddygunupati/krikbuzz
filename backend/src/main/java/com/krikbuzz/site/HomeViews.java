package com.krikbuzz.site;

import com.krikbuzz.match.MatchViews;
import java.util.List;

/** What the landing screen needs: hero copy, headline stats and the match cards. */
public final class HomeViews {

    private HomeViews() {
    }

    public record Cta(String label, String href) {
    }

    public record Hero(String heading, String sub, String body, Cta primaryCta, Cta secondaryCta) {
    }

    public record Stat(String label, String value) {
    }

    public record Feed(Hero hero, List<Stat> stats, List<MatchViews.Summary> matches) {
    }
}
