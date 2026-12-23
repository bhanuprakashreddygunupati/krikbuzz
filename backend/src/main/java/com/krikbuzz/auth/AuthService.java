package com.krikbuzz.auth;

import com.krikbuzz.common.ApiException;
import com.krikbuzz.common.RateLimiter;
import com.krikbuzz.config.KrikbuzzProperties;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private static final Duration ATTEMPT_WINDOW = Duration.ofMinutes(1);
    private static final Duration CODE_LIFETIME = Duration.ofMinutes(15);
    private static final SecureRandom RANDOM = new SecureRandom();

    /** Which countries ride on which dial code, so a mismatched pair cannot slip through. */
    private static final Map<String, Set<String>> DIAL_COUNTRIES = Map.ofEntries(
            Map.entry("+91", Set.of("IN")), Map.entry("+92", Set.of("PK")), Map.entry("+94", Set.of("LK")),
            Map.entry("+880", Set.of("BD")), Map.entry("+977", Set.of("NP")), Map.entry("+93", Set.of("AF")),
            Map.entry("+61", Set.of("AU")), Map.entry("+64", Set.of("NZ")), Map.entry("+44", Set.of("GB")),
            Map.entry("+27", Set.of("ZA")), Map.entry("+263", Set.of("ZW")), Map.entry("+1", Set.of("US", "CA", "JM",
                    "BB", "TT", "BM", "BS", "GD", "KY", "VC", "LC", "AG", "DM", "VG", "VI", "PR", "SX", "AW", "CW")),
            Map.entry("+971", Set.of("AE")), Map.entry("+966", Set.of("SA")), Map.entry("+65", Set.of("SG")),
            Map.entry("+60", Set.of("MY")), Map.entry("+86", Set.of("CN")), Map.entry("+81", Set.of("JP")),
            Map.entry("+82", Set.of("KR")), Map.entry("+49", Set.of("DE")), Map.entry("+33", Set.of("FR")),
            Map.entry("+353", Set.of("IE")), Map.entry("+31", Set.of("NL")), Map.entry("+34", Set.of("ES")),
            Map.entry("+39", Set.of("IT")), Map.entry("+46", Set.of("SE")), Map.entry("+47", Set.of("NO")),
            Map.entry("+45", Set.of("DK")), Map.entry("+48", Set.of("PL")), Map.entry("+420", Set.of("CZ")),
            Map.entry("+351", Set.of("PT")), Map.entry("+30", Set.of("GR")), Map.entry("+90", Set.of("TR")),
            Map.entry("+52", Set.of("MX")), Map.entry("+55", Set.of("BR")), Map.entry("+234", Set.of("NG")),
            Map.entry("+254", Set.of("KE")), Map.entry("+20", Set.of("EG")), Map.entry("+7", Set.of("RU", "KZ")),
            Map.entry("+380", Set.of("UA")));

    private final UserRepository users;
    private final VerificationRepository verifications;
    private final PasswordEncoder passwords;
    private final TokenService tokens;
    private final RateLimiter limiter;
    private final Clock clock;
    private final int attemptsPerMinute;
    private final boolean demoVerification;
    private final String unknownUserHash;

    public AuthService(UserRepository users, VerificationRepository verifications, PasswordEncoder passwords,
            TokenService tokens, RateLimiter limiter, Clock clock, KrikbuzzProperties properties) {
        this.users = users;
        this.verifications = verifications;
        this.passwords = passwords;
        this.tokens = tokens;
        this.limiter = limiter;
        this.clock = clock;
        this.attemptsPerMinute = properties.security().loginAttemptsPerMinute();
        this.demoVerification = properties.security().demoVerification();
        this.unknownUserHash = passwords.encode("no such user");
    }

    public record Session(String token, UserView user) {
    }

    public record UserView(String id, String name, String email, Role role, String country) {
    }

    /** Where the two verification messages went. */
    public record SentTo(String email, String mobile) {
    }

    /** The verification links and codes. Only handed out while the server runs without a mail or SMS gateway. */
    public record Delivery(String emailCode, String mobileCode, String emailLink, String mobileLink) {
    }

    /**
     * The one shape every auth call answers with: either a signed-in {@code token} with its {@code user}, or a
     * {@code PENDING_VERIFICATION} with the messages that were sent. Callers check {@code status}.
     */
    public record AuthOutcome(String status, String token, UserView user, SentTo sentTo, Delivery delivery) {
        static AuthOutcome signedIn(Session session) {
            return new AuthOutcome("SIGNED_IN", session.token(), session.user(), null, null);
        }

        static AuthOutcome pending(UserView user, SentTo sentTo, Delivery delivery) {
            return new AuthOutcome("PENDING_VERIFICATION", null, user, sentTo, delivery);
        }
    }

    /** Registers a fan and sends both verification messages. No token until they have answered both. */
    public AuthOutcome signUp(String name, String email, String password, String dialCode, String mobile,
            String country) {
        String home = country.strip().toUpperCase(Locale.ROOT);
        String dial = dialCode.strip();
        if (!DIAL_COUNTRIES.getOrDefault(dial, Set.of()).contains(home)) {
            throw ApiException.badRequest("COUNTRY_MISMATCH",
                    "That country code does not belong to that country. Check the mobile number again.");
        }
        String address = normalise(email);
        String number = mobile.strip();
        User user;
        try {
            user = users.insert(new User(null, name.strip(), address, passwords.encode(password), Role.FAN,
                    clock.instant(), dial, number, home, false, false));
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict("EMAIL_TAKEN", "An account with this email already exists");
        }
        return pendingFor(user, true);
    }

    /** Signs a fan in, or points them at the verification they still owe. */
    public AuthOutcome logIn(String email, String password) {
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
        if (user.get().awaitingVerification()) {
            return pendingFor(user.get(), false);
        }
        return AuthOutcome.signedIn(sessionFor(user.get()));
    }

    /** Closes both channels at once and opens the account. */
    public AuthOutcome verify(String email, String emailCode, String mobileCode) {
        String address = normalise(email);
        checkCodeRate(address);
        Verification codes = liveCodes(address);
        if (!codes.emailCode().equals(emailCode.strip()) || !codes.mobileCode().equals(mobileCode.strip())) {
            throw ApiException.badRequest("INVALID_CODE", "Those codes do not match. Check both messages again.");
        }
        return openAccount(address);
    }

    /** The one-click path from a message link: verifies one channel; the account opens when both are done. */
    public AuthOutcome verifyLink(String email, String channel, String token) {
        String address = normalise(email);
        checkCodeRate(address);
        Verification codes = liveCodes(address);
        String want = channel.equals("mobile") ? codes.mobileCode() : codes.emailCode();
        if (!want.equals(token.strip())) {
            throw ApiException.badRequest("INVALID_CODE", "That link does not match. Ask for a new message.");
        }
        User user = users.findByEmail(address).orElseThrow(() -> ApiException.badRequest("NOT_PENDING",
                "No account is waiting for verification with this email."));
        boolean emailDone = channel.equals("mobile") ? Boolean.TRUE.equals(user.emailVerified()) : true;
        boolean mobileDone = channel.equals("email") ? Boolean.TRUE.equals(user.mobileVerified()) : true;
        if (emailDone && mobileDone) {
            return openAccount(address);
        }
        // One channel is now proven; keep the codes alive for the other one and report the half-done state.
        users.save(new User(user.id(), user.name(), user.email(), user.passwordHash(), user.role(), user.createdAt(),
                user.dialCode(), user.mobile(), user.country(),
                emailDone ? true : user.emailVerified(), mobileDone ? true : user.mobileVerified()));
        return AuthOutcome.pending(viewOf(user), sentTo(user), delivery(user, codes));
    }

    /** Sends fresh codes to a fan who still owes verification. */
    public AuthOutcome resend(String email) {
        String address = normalise(email);
        limiter.check("verify:resend:" + address, 5, ATTEMPT_WINDOW).ifPresent(wait -> {
            throw ApiException.rateLimited("Too many messages from here. Wait a minute.", wait);
        });
        User user = users.findByEmail(address).orElseThrow(() -> ApiException.badRequest("NOT_PENDING",
                "No account is waiting for verification with this email."));
        if (!user.awaitingVerification()) {
            throw ApiException.conflict("ALREADY_VERIFIED", "This account is already verified.");
        }
        return pendingFor(user, true);
    }

    /** For the admin account and tests: a plain registration without verification. */
    User register(String name, String email, String password, Role role) {
        try {
            return users.insert(new User(null, name.strip(), normalise(email), passwords.encode(password), role,
                    clock.instant()));
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict("EMAIL_TAKEN", "An account with this email already exists");
        }
    }

    private AuthOutcome pendingFor(User user, boolean refresh) {
        Verification codes = refresh ? null : verifications.findById(user.email())
                .filter(still -> still.expiresAt().isAfter(clock.instant())).orElse(null);
        if (codes == null) {
            codes = new Verification(user.email(), sixDigits(), sixDigits(),
                    clock.instant().plus(CODE_LIFETIME));
            verifications.save(codes);
            log.info("Verification for {}: email code {}, mobile code {} to {}{}", user.email(), codes.emailCode(),
                    codes.mobileCode(), user.dialCode(), user.mobile());
        }
        return AuthOutcome.pending(viewOf(user), sentTo(user), delivery(user, codes));
    }

    private AuthOutcome openAccount(String address) {
        User user = users.findByEmail(address).orElseThrow(() -> ApiException.badRequest("NOT_PENDING",
                "No account is waiting for verification with this email."));
        verifications.deleteById(address);
        User open = new User(user.id(), user.name(), user.email(), user.passwordHash(), user.role(), user.createdAt(),
                user.dialCode(), user.mobile(), user.country(), true, true);
        users.save(open);
        return AuthOutcome.signedIn(sessionFor(open));
    }

    private Verification liveCodes(String address) {
        Verification codes = verifications.findById(address).orElseThrow(() -> ApiException.badRequest("CODE_EXPIRED",
                "Those codes have expired. Ask for new ones."));
        if (codes.expiresAt().isBefore(clock.instant())) {
            verifications.deleteById(address);
            throw ApiException.badRequest("CODE_EXPIRED", "Those codes have expired. Ask for new ones.");
        }
        return codes;
    }

    private void checkCodeRate(String address) {
        limiter.check("verify:" + address, 10, ATTEMPT_WINDOW).ifPresent(wait -> {
            throw ApiException.rateLimited("Too many attempts. Wait a minute before trying again.", wait);
        });
    }

    private Delivery delivery(User user, Verification codes) {
        if (!demoVerification) {
            // With a real mail or SMS gateway the codes go out through it and never touch the browser.
            return null;
        }
        return new Delivery(codes.emailCode(), codes.mobileCode(),
                "/api/auth/verify-link?email=" + user.email() + "&channel=email&token=" + codes.emailCode(),
                "/api/auth/verify-link?email=" + user.email() + "&channel=mobile&token=" + codes.mobileCode());
    }

    private static SentTo sentTo(User user) {
        return new SentTo(user.email(), user.dialCode() + " " + user.mobile());
    }

    private static UserView viewOf(User user) {
        return new UserView(user.id(), user.name(), user.email(), user.role(), user.country());
    }

    private Session sessionFor(User user) {
        return new Session(tokens.issue(user), viewOf(user));
    }

    private static String sixDigits() {
        return String.valueOf(100000 + RANDOM.nextInt(900000));
    }

    static String normalise(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
