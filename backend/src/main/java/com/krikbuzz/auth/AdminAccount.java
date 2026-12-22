package com.krikbuzz.auth;

import com.krikbuzz.common.ApiException;
import com.krikbuzz.config.KrikbuzzProperties;
import java.security.SecureRandom;
import java.util.HexFormat;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/** Creates the admin on first start. An account that already exists is left alone. */
@Component
public class AdminAccount implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminAccount.class);

    private final AuthService auth;
    private final UserRepository users;
    private final KrikbuzzProperties.Security settings;

    public AdminAccount(AuthService auth, UserRepository users, KrikbuzzProperties properties) {
        this.auth = auth;
        this.users = users;
        this.settings = properties.security();
    }

    @Override
    public void run(ApplicationArguments args) {
        String email = AuthService.normalise(settings.adminEmail());
        if (users.findByEmail(email).isPresent()) {
            return;
        }
        boolean generated = settings.adminPassword().isBlank();
        String password = generated ? randomPassword() : settings.adminPassword();
        try {
            auth.register("Match Admin", email, password, Role.ADMIN);
        } catch (ApiException e) {
            log.info("Another server created the admin account first");
            return;
        }
        if (generated) {
            log.warn("ADMIN_PASSWORD is not set. Created {} with the password {}", email, password);
        } else {
            log.info("Created the admin account {}", email);
        }
    }

    private static String randomPassword() {
        byte[] bytes = new byte[12];
        new SecureRandom().nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }
}
