package com.krikbuzz.websocket;

import com.krikbuzz.config.KrikbuzzProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketTransportRegistration;

/** STOMP at {@code /ws}. {@link BallStreamConfig} serves the same address to clients that do not use STOMP. */
@Configuration
@EnableWebSocketMessageBroker
class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    static final String PATH = "/ws";
    private static final long HEARTBEAT_MILLIS = 10_000;

    private final KrikbuzzProperties.Realtime settings;
    private final StreamRequestInterceptor streamRequests;
    private final StompGuard guard;
    private final StompReplays replays;

    WebSocketConfig(KrikbuzzProperties properties, StreamRequestInterceptor streamRequests, StompGuard guard,
            StompReplays replays) {
        this.settings = properties.realtime();
        this.streamRequests = streamRequests;
        this.guard = guard;
        this.replays = replays;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        // Frames from one client are handled in the order it sent them. The replay relies on that: the subscription
        // to live balls has to be active before the replay is read.
        registry.setPreserveReceiveOrder(true);
        registry.addEndpoint(PATH)
                .setAllowedOriginPatterns(settings.allowedOrigins().toArray(String[]::new))
                .addInterceptors(streamRequests);
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic", "/queue")
                .setHeartbeatValue(new long[] {HEARTBEAT_MILLIS, HEARTBEAT_MILLIS})
                .setTaskScheduler(heartbeats());
        registry.setUserDestinationPrefix("/user");
        // Without this, two balls sent in quick succession could overtake each other.
        registry.setPreservePublishOrder(true);
    }

    private static TaskScheduler heartbeats() {
        ThreadPoolTaskScheduler scheduler = new ThreadPoolTaskScheduler();
        scheduler.setThreadNamePrefix("stomp-heartbeat-");
        scheduler.setDaemon(true);
        scheduler.initialize();
        return scheduler;
    }

    @Override
    public void configureWebSocketTransport(WebSocketTransportRegistration transport) {
        // A client that cannot keep up is disconnected. It comes back with its last seq and loses nothing.
        transport.setSendTimeLimit(10_000).setSendBufferSizeLimit(1024 * 1024).setMessageSizeLimit(16 * 1024);
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration inbound) {
        inbound.interceptors(guard, replays);
    }
}
