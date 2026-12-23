package com.krikbuzz.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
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
            @Utf8Size(max = 72, message = "Choose a shorter password") String password,
            @NotBlank(message = "Choose the country of your mobile number")
            @Pattern(regexp = "\\+[1-9]\\d{0,3}", message = "Enter a country code like +91") String dialCode,
            @NotBlank(message = "Enter your mobile number")
            @Pattern(regexp = "\\d{6,14}", message = "Enter a valid mobile number") String mobile,
            @NotBlank(message = "Choose the country of your mobile number")
            @Pattern(regexp = "[A-Za-z]{2}", message = "Choose a country") String country) {
    }

    public record LoginRequest(
            @NotBlank(message = "Enter your email") String email,
            @NotBlank(message = "Enter your password") String password) {
    }

    public record VerifyRequest(
            @NotBlank(message = "Enter the codes") String email,
            @NotBlank(message = "Enter the code from your email") String emailCode,
            @NotBlank(message = "Enter the code from your mobile") String mobileCode) {
    }

    public record ResendRequest(
            @NotBlank(message = "Enter your email") String email) {
    }

    /**
     * Registers a fan and sends the two verification messages. Answers with {@code PENDING_VERIFICATION}; the token
     * only comes from {@code /verify} or a later {@code /login}. Admins only come from the server configuration.
     */
    @PostMapping("/signup")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthService.AuthOutcome signUp(@Valid @RequestBody SignUpRequest request) {
        return auth.signUp(request.name(), request.email(), request.password(), request.dialCode(), request.mobile(),
                request.country());
    }

    /** Signs in, or answers {@code PENDING_VERIFICATION} with fresh codes while verification is still owed. */
    @PostMapping("/login")
    public AuthService.AuthOutcome logIn(@Valid @RequestBody LoginRequest request) {
        return auth.logIn(request.email(), request.password());
    }

    /** Both codes at once: the account opens and the session begins. */
    @PostMapping("/verify")
    public AuthService.AuthOutcome verify(@Valid @RequestBody VerifyRequest request) {
        return auth.verify(request.email(), request.emailCode(), request.mobileCode());
    }

    /** New codes for a fan who lost the first pair. */
    @PostMapping("/resend")
    public AuthService.AuthOutcome resend(@Valid @RequestBody ResendRequest request) {
        return auth.resend(request.email());
    }

    /** The link in a verification message: proves one channel, like typing its code. */
    @GetMapping("/verify-link")
    public Map<String, Object> verifyLink(@RequestParam String email, @RequestParam String channel,
            @RequestParam String token) {
        AuthService.AuthOutcome outcome = auth.verifyLink(email, channel, token);
        return Map.of("status", outcome.status(), "channel", channel);
    }
}
