package com.krikbuzz.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    /** The upper limit on the password is the longest input BCrypt takes into account, in bytes. */
    public record SignUpRequest(
            @NotBlank(message = "Enter your name")
            @Size(max = 40, message = "Use at most 40 characters for your name") String name,
            @NotBlank(message = "Enter your email")
            @Email(message = "Enter a valid email address")
            @Size(max = 254, message = "Enter a valid email address") String email,
            @NotBlank(message = "Choose a password")
            @Size(min = 8, message = "Use at least 8 characters for your password")
            @Utf8Size(max = 72, message = "Choose a shorter password") String password) {
    }

    public record LoginRequest(
            @NotBlank(message = "Enter your email") String email,
            @NotBlank(message = "Enter your password") String password) {
    }

    /** Registers a fan. Admins only come from the server configuration. */
    @PostMapping("/signup")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthService.Session signUp(@Valid @RequestBody SignUpRequest request) {
        return auth.signUp(request.name(), request.email(), request.password());
    }

    @PostMapping("/login")
    public AuthService.Session logIn(@Valid @RequestBody LoginRequest request) {
        return auth.logIn(request.email(), request.password());
    }
}
