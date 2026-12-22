package com.krikbuzz.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.task.TaskExecutor;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;

/** Scoring, delivery and AI each have their own threads, so that a slow one cannot hold up the others. */
@Configuration
public class ThreadingConfig {

    /** Runs the simulator, the catch-up and other regular jobs. Spring picks this bean by its name. */
    @Bean
    ThreadPoolTaskScheduler taskScheduler() {
        ThreadPoolTaskScheduler scheduler = new ThreadPoolTaskScheduler();
        scheduler.setPoolSize(4);
        scheduler.setThreadNamePrefix("schedule-");
        return scheduler;
    }

    /** Writes balls and replays to plain WebSocket clients. */
    @Bean
    TaskExecutor ballSender() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(Math.max(8, 2 * Runtime.getRuntime().availableProcessors()));
        executor.setThreadNamePrefix("ball-sender-");
        return executor;
    }

    /** Hands events to the other servers. One thread keeps them in order. */
    @Bean
    TaskExecutor redisSender() {
        return singleThread("redis-sender-", 10_000);
    }

    /** Handles events from the other servers, in the order Redis delivers them. */
    @Bean
    TaskExecutor redisReceiver() {
        return singleThread("redis-receiver-", 10_000);
    }

    /** Settles predictions and everything else that follows a ball. One thread keeps the balls in order. */
    @Bean
    TaskExecutor afterBall() {
        return singleThread("after-ball-", 10_000);
    }

    /**
     * Waits for the LLM. The queue is short on purpose: commentary that arrives a minute late is worth less than a
     * built-in line now. When the queue is full, work is refused and the caller uses its built-in text.
     */
    @Bean
    TaskExecutor aiWorker() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(3);
        executor.setMaxPoolSize(3);
        executor.setQueueCapacity(10);
        executor.setThreadNamePrefix("ai-");
        return executor;
    }

    private static TaskExecutor singleThread(String name, int queueCapacity) {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(1);
        executor.setMaxPoolSize(1);
        executor.setQueueCapacity(queueCapacity);
        executor.setThreadNamePrefix(name);
        return executor;
    }
}
