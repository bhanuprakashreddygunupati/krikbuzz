package com.krikbuzz;

import com.krikbuzz.config.KrikbuzzProperties;
import java.util.Map;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.source.MapConfigurationPropertySource;

/** Settings for tests that do not start the application: the defaults, apart from the given ones. */
public final class TestSettings {

    private TestSettings() {
    }

    public static KrikbuzzProperties with(Map<String, String> overrides) {
        return new Binder(new MapConfigurationPropertySource(overrides))
                .bindOrCreate("krikbuzz", KrikbuzzProperties.class);
    }
}
