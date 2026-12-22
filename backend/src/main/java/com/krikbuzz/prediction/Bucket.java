package com.krikbuzz.prediction;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;

/** Range of runs a fan can predict for an over. */
public enum Bucket {
    LOW("0-5", 5),
    MEDIUM("6-10", 10),
    HIGH("11+", Integer.MAX_VALUE);

    public static final int CORRECT = 10;
    private static final int ADJACENT = 3;

    private final String label;
    private final int max;

    Bucket(String label, int max) {
        this.label = label;
        this.max = max;
    }

    @JsonValue
    public String label() {
        return label;
    }

    /** Accepts "6-10", and also "6–10" with the dash that the page shows. */
    @JsonCreator
    static Bucket parse(String text) {
        String wanted = text.strip().replace('\u2013', '-');
        return Arrays.stream(values())
                .filter(bucket -> bucket.label.equals(wanted))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unknown bucket " + text));
    }

    public static Bucket containing(int runs) {
        return Arrays.stream(values()).filter(bucket -> runs <= bucket.max).findFirst().orElseThrow();
    }

    /** 10 for the right range, 3 for the one next to it, otherwise 0. */
    public int pointsFor(int runs) {
        return switch (Math.abs(ordinal() - containing(runs).ordinal())) {
            case 0 -> CORRECT;
            case 1 -> ADJACENT;
            default -> 0;
        };
    }

    public static Map<Bucket, Integer> pointsForEach(int runs) {
        Map<Bucket, Integer> points = new LinkedHashMap<>();
        for (Bucket bucket : values()) {
            points.put(bucket, bucket.pointsFor(runs));
        }
        return points;
    }
}
