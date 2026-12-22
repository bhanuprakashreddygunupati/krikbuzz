package com.krikbuzz;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/** A fan with a plain WebSocket on {@code /ws?matchId=demo&since=...}. */
public final class PlainClient implements WebSocket.Listener, AutoCloseable {

    private static final HttpClient HTTP = HttpClient.newHttpClient();
    private static final ObjectMapper JSON = new ObjectMapper();

    private final List<JsonNode> balls = new CopyOnWriteArrayList<>();
    private final Map<Long, Long> receivedAt = new ConcurrentHashMap<>();
    private final StringBuilder partial = new StringBuilder();
    private final WebSocket socket;

    private PlainClient(int port, String query) {
        this.socket = HTTP.newWebSocketBuilder()
                .buildAsync(URI.create("ws://localhost:%d/ws?%s".formatted(port, query)), this).join();
    }

    public static PlainClient connect(int port, String matchId, long since) {
        return new PlainClient(port, "matchId=%s&since=%d".formatted(matchId, since));
    }

    public static PlainClient connect(int port, String query) {
        return new PlainClient(port, query);
    }

    @Override
    public CompletionStage<?> onText(WebSocket webSocket, CharSequence data, boolean last) {
        partial.append(data);
        if (last) {
            try {
                JsonNode ball = JSON.readTree(partial.toString());
                receivedAt.put(ball.get("seq").asLong(), System.nanoTime());
                balls.add(ball);
            } catch (Exception e) {
                throw new IllegalStateException(e);
            } finally {
                partial.setLength(0);
            }
        }
        webSocket.request(1);
        return null;
    }

    public List<JsonNode> balls() {
        return balls;
    }

    public List<Long> seqs() {
        return balls.stream().map(ball -> ball.get("seq").asLong()).toList();
    }

    /** {@link System#nanoTime()} at which the ball arrived. */
    public long receivedAt(long seq) {
        return receivedAt.get(seq);
    }

    @Override
    public void close() {
        socket.abort();
    }
}
