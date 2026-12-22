package com.krikbuzz.config;

import java.time.Clock;
import java.util.Random;
import java.util.UUID;
import java.util.random.RandomGenerator;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class CoreConfig {

    /** Identifies this server among several, for example as the owner of the simulator lease. */
    public record ServerId(String value) {
    }

    @Bean
    ServerId serverId() {
        return new ServerId(UUID.randomUUID().toString());
    }

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }

    @Bean
    RandomGenerator randomGenerator() {
        return new Random();
    }
}
