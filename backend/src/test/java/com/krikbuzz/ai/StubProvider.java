package com.krikbuzz.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.function.Function;

/** Stands in for the Gemini API on a local port. */
final class StubProvider implements AutoCloseable {

    private static final ObjectMapper JSON = new ObjectMapper();

    record Response(int status, String body) {

        static Response text(String text) {
            return candidate(text, "STOP");
        }

        static Response candidate(String text, String finishReason) {
            return new Response(200, write(Map.of("candidates", List.of(Map.of(
                    "content", Map.of("role", "model", "parts", List.of(Map.of("text", text))),
                    "finishReason", finishReason)))));
        }

        static Response blocked(String reason) {
            return new Response(200, write(Map.of("promptFeedback", Map.of("blockReason", reason))));
        }

        private static String write(Object body) {
            try {
                return JSON.writeValueAsString(body);
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
        }
    }

    private final HttpServer server;
    private final List<JsonNode> requests = new CopyOnWriteArrayList<>();
    private final List<HttpExchange> exchanges = new CopyOnWriteArrayList<>();
    private volatile Function<JsonNode, Response> behaviour;

    StubProvider(Function<JsonNode, Response> behaviour) {
        this.behaviour = behaviour;
        try {
            server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        server.setExecutor(Executors.newCachedThreadPool(task -> {
            Thread thread = new Thread(task, "stub-provider");
            thread.setDaemon(true);
            return thread;
        }));
        server.createContext("/", this::handle);
        server.start();
    }

    private void handle(HttpExchange exchange) throws IOException {
        JsonNode request = JSON.readTree(exchange.getRequestBody());
        exchanges.add(exchange);
        requests.add(request);
        Response response = behaviour.apply(request);
        byte[] body = response.body().getBytes(StandardCharsets.UTF_8);
        exchange.sendResponseHeaders(response.status(), body.length);
        exchange.getResponseBody().write(body);
        exchange.close();
    }

    void answerWith(Function<JsonNode, Response> newBehaviour) {
        behaviour = newBehaviour;
    }

    /** Request bodies in the order they arrived. */
    List<JsonNode> requests() {
        return requests;
    }

    HttpExchange lastExchange() {
        return exchanges.getLast();
    }

    String url() {
        return "http://localhost:" + server.getAddress().getPort();
    }

    /** What the prompt says, without the instructions. */
    static String input(JsonNode request) {
        return request.at("/contents/0/parts/0/text").asText();
    }

    @Override
    public void close() {
        server.stop(0);
    }
}
