package com.krikbuzz.site;

import com.krikbuzz.auth.UserRepository;
import com.krikbuzz.match.MatchRepository;
import com.krikbuzz.match.MatchViews;
import com.krikbuzz.prediction.PredictionRepository;
import java.time.Duration;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The landing feed of the sample design: hero copy, live counters and the match cards. */
@RestController
@RequestMapping("/api/home")
public class HomeController {

    private static final CacheControl ONE_SECOND = CacheControl.maxAge(Duration.ofSeconds(1)).cachePublic();

    private final MatchRepository matches;
    private final UserRepository users;
    private final PredictionRepository predictions;

    public HomeController(MatchRepository matches, UserRepository users, PredictionRepository predictions) {
        this.matches = matches;
        this.users = users;
        this.predictions = predictions;
    }

    @GetMapping
    public ResponseEntity<HomeViews.Feed> feed() {
        List<MatchViews.Summary> cards = matches.findAll().stream().map(MatchViews.Summary::of).toList();
        String entry = cards.isEmpty() ? "/matches" : "/matches/" + cards.getFirst().id();
        HomeViews.Hero hero = new HomeViews.Hero(
                "Krikbuzz Live",
                "Every ball. Every fan. One place.",
                "Ball-by-ball scores, predictions, fan chat and AI answers \u2014 as it happens.",
                new HomeViews.Cta("Open Match Centre", entry),
                new HomeViews.Cta("Join the Crowd", entry + "/fans"));
        List<HomeViews.Stat> stats = List.of(
                new HomeViews.Stat("Matches", Long.toString(matches.count())),
                new HomeViews.Stat("Fans", Long.toString(users.count())),
                new HomeViews.Stat("Predictions", Long.toString(predictions.count())));
        return ResponseEntity.ok().cacheControl(ONE_SECOND).body(new HomeViews.Feed(hero, stats, cards));
    }
}
