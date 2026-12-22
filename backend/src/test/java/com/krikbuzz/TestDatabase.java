package com.krikbuzz;

import de.bwaldvogel.mongo.MongoServer;
import de.bwaldvogel.mongo.backend.memory.MemoryBackend;
import java.net.InetSocketAddress;
import java.util.UUID;

/**
 * Database for the integration tests. Uses the server in {@code TEST_MONGODB_URI} when it is set, as in CI. Otherwise
 * an in-memory server that speaks the MongoDB protocol is started, so the tests run without any setup.
 */
public final class TestDatabase {

    private static final String SERVER = System.getenv("TEST_MONGODB_URI") != null
            ? System.getenv("TEST_MONGODB_URI")
            : startInMemoryServer();

    private TestDatabase() {
    }

    /** Address of a new, empty database. */
    public static String freshUri() {
        return "%s/test-%s".formatted(SERVER, UUID.randomUUID());
    }

    private static String startInMemoryServer() {
        InetSocketAddress address = new MongoServer(new MemoryBackend()).bind();
        return "mongodb://%s:%d".formatted(address.getHostString(), address.getPort());
    }
}
