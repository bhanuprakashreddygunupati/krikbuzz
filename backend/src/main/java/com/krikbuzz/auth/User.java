package com.krikbuzz.auth;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/** @param email always lower case, so the unique index also catches different capitalisation */
@Document("users")
public record User(@Id String id, String name, String email, String passwordHash, Role role, Instant createdAt) {
}
