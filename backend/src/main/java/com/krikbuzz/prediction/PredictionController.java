package com.krikbuzz.prediction;

import com.krikbuzz.auth.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/matches/{matchId}/predictions")
public class PredictionController {

    private final PredictionService predictions;

    public PredictionController(PredictionService predictions) {
        this.predictions = predictions;
    }

    /**
     * @param innings optional, 1 or 2; defaults to the innings of the next over
     * @param over    zero-based like the {@code over} of a ball event, so 17 is the 18th over
     * @param bucket  "0-5", "6-10" or "11+"
     */
    public record PredictionRequest(
            @Min(value = 1, message = "'innings' must be 1 or 2")
            @Max(value = 2, message = "'innings' must be 1 or 2") Integer innings,
            @NotNull(message = "Say which over you are predicting")
            @Min(value = 0, message = "'over' cannot be negative") Integer over,
            @NotNull(message = "Pick a range of runs: 0-5, 6-10 or 11+") Bucket bucket) {
    }

    public record PredictionView(String id, String matchId, int innings, int over, Bucket bucket,
            Prediction.Status status, int points, Integer runs, Instant createdAt) {

        static PredictionView of(Prediction prediction) {
            return new PredictionView(prediction.id(), prediction.matchId(), prediction.innings(), prediction.over(),
                    prediction.bucket(), prediction.status(), prediction.points(), prediction.runs(),
                    prediction.createdAt());
        }
    }

    public record PredictionList(List<PredictionView> predictions) {
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PredictionView predict(@PathVariable String matchId, @Valid @RequestBody PredictionRequest request,
            @AuthenticationPrincipal CurrentUser fan) {
        return PredictionView.of(predictions.predict(fan, matchId, request.innings(), request.over(),
                request.bucket()));
    }

    @GetMapping("/me")
    public PredictionList mine(@PathVariable String matchId, @AuthenticationPrincipal CurrentUser fan) {
        return new PredictionList(predictions.ofFan(fan, matchId).stream().map(PredictionView::of).toList());
    }
}
