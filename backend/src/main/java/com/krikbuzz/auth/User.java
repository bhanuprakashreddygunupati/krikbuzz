package com.krikbuzz.auth;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A fan's account. A new sign-up waits until both verification flags are true before it may sign in. Accounts that
 * predate verification — and the server-made admin — leave the flags null and count as verified.
 *
 * @param email always lower case, so the unique index also catches different capitalisation
 * @param country the two-letter country of the mobile number, the fan's assumed home country
 */
@Document("users")
public record User(@Id String id, String name, String email, String passwordHash, Role role, Instant createdAt,
        String dialCode, String mobile, String country, Boolean emailVerified, Boolean mobileVerified) {

    /** An account without a mobile number, such as the admin: treated as verified. */
    public User(String id, String name, String email, String passwordHash, Role role, Instant createdAt) {
        this(id, name, email, passwordHash, role, createdAt, null, null, null, null, null);
    }

    /** Whether any channel still waits for its verification message. */
    public boolean awaitingVerification() {
        return Boolean.FALSE.equals(emailVerified) || Boolean.FALSE.equals(mobileVerified);
    }
}
