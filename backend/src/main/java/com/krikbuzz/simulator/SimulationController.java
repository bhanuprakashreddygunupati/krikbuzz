package com.krikbuzz.simulator;

import com.krikbuzz.ball.BallController.BallsResponse;
import com.krikbuzz.ball.BallEvent;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Admin only; see SecurityConfig. */
@RestController
public class SimulationController {

    private final SimulationService simulation;

    public SimulationController(SimulationService simulation) {
        this.simulation = simulation;
    }

    /** Both fields are optional. An empty request bowls one random ball. */
    public record SimulationRequest(
            @Min(value = 1, message = "'count' must be at least 1")
            @Max(value = 120, message = "'count' cannot exceed 120") Integer count,
            Outcome outcome) {
    }

    @PostMapping("/api/matches/{matchId}/simulate")
    public BallsResponse simulate(@PathVariable String matchId,
            @Valid @RequestBody(required = false) SimulationRequest request) {
        int count = request == null || request.count() == null ? 1 : request.count();
        Outcome outcome = request == null || request.outcome() == null ? Outcome.RANDOM : request.outcome();
        return new BallsResponse(simulation.bowl(matchId, outcome, count).stream().map(BallEvent::from).toList());
    }
}
