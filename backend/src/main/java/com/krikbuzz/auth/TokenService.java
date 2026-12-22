package com.krikbuzz.auth;

import com.krikbuzz.config.KrikbuzzProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;
import javax.crypto.SecretKey;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/** Issues and reads the signed tokens that identify a user. */
@Service
public class TokenService {

    private static final Logger log = LoggerFactory.getLogger(TokenService.class);
    private static final String BEARER = "Bearer ";

    private final SecretKey key;
    private final Duration lifetime;
    private final Clock clock;

    public TokenService(KrikbuzzProperties properties, Clock clock) {
        String secret = properties.security().jwtSecret();
        if (secret.isBlank()) {
            log.warn("JWT_SECRET is not set. Using a random one, so everyone is signed out when this server restarts.");
            this.key = Jwts.SIG.HS256.key().build();
        } else {
            this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        }
        this.lifetime = properties.security().tokenLifetime();
        this.clock = clock;
    }

    public String issue(User user) {
        Instant now = clock.instant();
        return Jwts.builder()
                .subject(user.id())
                .claim("name", user.name())
                .claim("role", user.role().name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(lifetime)))
                .signWith(key)
                .compact();
    }

    /** Reads an {@code Authorization} header. Empty when it is missing, expired or not signed by us. */
    public Optional<CurrentUser> authenticate(String authorizationHeader) {
        if (authorizationHeader == null || !authorizationHeader.startsWith(BEARER)) {
            return Optional.empty();
        }
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(key)
                    .clock(() -> Date.from(clock.instant()))
                    .build()
                    .parseSignedClaims(authorizationHeader.substring(BEARER.length()))
                    .getPayload();
            return Optional.of(new CurrentUser(claims.getSubject(), claims.get("name", String.class),
                    Role.valueOf(claims.get("role", String.class))));
        } catch (JwtException | IllegalArgumentException e) {
            log.debug("Ignoring an invalid token: {}", e.getMessage());
            return Optional.empty();
        }
    }
}
