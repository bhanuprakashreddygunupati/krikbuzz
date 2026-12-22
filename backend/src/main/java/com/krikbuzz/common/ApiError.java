package com.krikbuzz.common;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.Map;

/** Body of every error response. {@code fields} is only present for validation errors. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiError(int status, String error, String message, Map<String, String> fields, Long retryAfterMs) {

    public static ApiError of(int status, String error, String message) {
        return new ApiError(status, error, message, null, null);
    }
}
