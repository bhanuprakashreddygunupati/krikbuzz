package com.krikbuzz.ball;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Limit;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface BallRepository extends MongoRepository<Ball, String> {

    List<Ball> findByMatchIdAndSeqGreaterThanOrderBySeqAsc(String matchId, long seq, Limit limit);

    Optional<Ball> findFirstByMatchIdOrderBySeqDesc(String matchId);

    List<Ball> findByMatchIdAndCycleAndInningsAndOverOrderBySeqAsc(String matchId, int cycle, int innings, int over);

    boolean existsByMatchIdAndCycleAndInningsAndOver(String matchId, int cycle, int innings, int over);

    List<Ball> findByMatchIdAndCycleOrderBySeqAsc(String matchId, int cycle);
}
