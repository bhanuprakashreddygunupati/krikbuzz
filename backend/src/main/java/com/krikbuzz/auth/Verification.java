package com.krikbuzz.auth;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * The two six-digit codes a new fan types (or clicks from the link in their messages) before the account opens. Keyed
 * by the lower-case email; asking for the codes again replaces them.
 *
 * @param emailCode   sent to the email address
 * @param mobileCode  sent to the mobile number
 * @param expiresAt   codes older than this are refused and thrown away
 */
@Document("verifications")
public record Verification(@Id String email, String emailCode, String mobileCode, Instant expiresAt) {
}
