package com.krikbuzz.auth;

import com.krikbuzz.common.ApiException;
import com.krikbuzz.common.RateLimiter;
import com.krikbuzz.config.KrikbuzzProperties;
import java.time.Clock;
import java.time.Duration;
import java.util.Locale;
import java.util.Optional;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private static final Duration ATTEMPT_WINDOW = Duration.ofMinutes(1);

    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final TokenService tokens;
    private final RateLimiter limiter;
    private final Clock clock;
    private final int attemptsPerMinute;
    private final String unknownUserHash;

    public AuthService(UserRepository users, PasswordEncoder passwords, TokenService tokens, RateLimiter limiter,
            Clock clock, KrikbuzzProperties properties) {
        this.users = users;
        this.passwords = passwords;
        this.tokens = tokens;
        this.limiter = limiter;
        this.clock = clock;
        this.attemptsPerMinute = properties.security().loginAttemptsPerMinute();
        this.unknownUserHash = passwords.encode("no such user");
    }

    public record Session(String token, UserView user) {
    }

    public record UserView(String id, String name, String email, Role role) {
    }

    public Session signUp(String name, String email, String password) {
        return sessionFor(register(name, email, password, Role.FAN));
    }

    public Session logIn(String email, String password) {
        String address = normalise(email);
        String attempts = "login:" + address;
        limiter.check(attempts, attemptsPerMinute, ATTEMPT_WINDOW).ifPresent(wait -> {
            throw ApiException.rateLimited("Too many failed sign-ins for this account. Wait a minute.", wait);
        });
        Optional<User> user = users.findByEmail(address);
        // Always compare a hash, so response times do not reveal which addresses have an account.
        boolean correct = passwords.matches(password, user.map(User::passwordHash).orElse(unknownUserHash));
        if (user.isEmpty() || !correct) {
            limiter.acquire(attempts, attemptsPerMinute, ATTEMPT_WINDOW);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Wrong email or password");
        }
        return sessionFor(user.get());
    }

    User register(String name, String email, String password, Role role) {
        try {
            return users.insert(new User(null, name.strip(), normalise(email), passwords.encode(password), role,
                    clock.instant()));
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict("EMAIL_TAKEN", "An account with this email already exists");
        }
    }

    private Session sessionFor(User user) {
        return new Session(tokens.issue(user), new UserView(user.id(), user.name(), user.email(), user.role()));
    }

    static String normalise(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
