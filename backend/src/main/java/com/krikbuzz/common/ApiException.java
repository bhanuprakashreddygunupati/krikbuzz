package com.krikbuzz.common;

import java.time.Duration;
import org.springframework.http.HttpStatus;

/** An expected failure with a stable machine-readable code, turned into JSON by {@link ApiExceptionHandler}. */
public class ApiException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    private final HttpStatus status;
    private final String code;
    private final Duration retryAfter;

    private ApiException(HttpStatus status, String code, String message, Duration retryAfter) {
        super(message);
        this.status = status;
        this.code = code;
        this.retryAfter = retryAfter;
    }

    public ApiException(HttpStatus status, String code, String message) {
        this(status, code, message, null);
    }

    public static ApiException badRequest(String code, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, message);
    }

    public static ApiException conflict(String code, String message) {
        return new ApiException(HttpStatus.CONFLICT, code, message);
    }

    public static ApiException matchNotFound(String matchId) {
        return new ApiException(HttpStatus.NOT_FOUND, "MATCH_NOT_FOUND", "There is no match with id " + matchId);
    }

    public static ApiException rateLimited(String message, Duration retryAfter) {
        return new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED", message, retryAfter);
    }

    public HttpStatus status() {
        return status;
    }

    public String code() {
        return code;
    }

    /** How long to wait before trying again, or null when waiting will not help. */
    public Duration retryAfter() {
        return retryAfter;
    }
}
