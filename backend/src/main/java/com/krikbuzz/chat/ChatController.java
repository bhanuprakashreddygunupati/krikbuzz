package com.krikbuzz.chat;

import com.krikbuzz.auth.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/matches/{matchId}/chat")
public class ChatController {

    private final ChatService chat;

    public ChatController(ChatService chat) {
        this.chat = chat;
    }

    public record ChatRequest(
            @NotBlank(message = "Write a message first")
            @Size(max = 280, message = "Keep your message under 280 characters") String text) {
    }

    public record ChatList(List<ChatMessage> messages) {
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ChatMessage post(@PathVariable String matchId, @Valid @RequestBody ChatRequest request,
            @AuthenticationPrincipal CurrentUser fan) {
        return chat.post(fan, matchId, request.text());
    }

    @GetMapping
    public ChatList latest(@PathVariable String matchId,
            @RequestParam(defaultValue = "50")
            @Min(value = 1, message = "'limit' must be at least 1")
            @Max(value = 200, message = "'limit' cannot exceed 200") int limit) {
        return new ChatList(chat.latest(matchId, limit));
    }
}
