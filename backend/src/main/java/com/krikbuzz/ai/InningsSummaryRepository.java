package com.krikbuzz.ai;

import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface InningsSummaryRepository extends MongoRepository<InningsSummary, String> {

    List<InningsSummary> findByMatchIdAndCycleOrderByInningsAsc(String matchId, int cycle);
}
