package com.krikbuzz.auth;

import java.security.Principal;

/** The signed-in user, as read from the token. {@link #getName()} is the user id, which STOMP uses for routing. */
public record CurrentUser(String id, String displayName, Role role) implements Principal {

    @Override
    public String getName() {
        return id;
    }
}
