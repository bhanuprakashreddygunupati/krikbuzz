package com.krikbuzz.records;

import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface MatchRecordRepository extends MongoRepository<MatchRecord, String> {

    List<MatchRecord> findByMatchIdOrderByEndedAtDesc(String matchId);
}
