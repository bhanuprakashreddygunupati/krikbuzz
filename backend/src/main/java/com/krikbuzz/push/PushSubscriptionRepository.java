package com.krikbuzz.push;

import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface PushSubscriptionRepository extends MongoRepository<PushSubscription, String> {

    List<PushSubscription> findByMatchId(String matchId);

    void deleteByEndpoint(String endpoint);
}
