package com.krikbuzz.chat;

import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface ChatRepository extends MongoRepository<ChatMessage, String> {

    List<ChatMessage> findByMatchIdOrderByTimestampDesc(String matchId, Limit limit);
}
