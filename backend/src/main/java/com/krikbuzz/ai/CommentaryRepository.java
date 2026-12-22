package com.krikbuzz.ai;

import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface CommentaryRepository extends MongoRepository<Commentary, String> {

    List<Commentary> findByMatchIdAndBallSeqGreaterThanOrderByBallSeqAsc(String matchId, long ballSeq, Limit limit);
}
