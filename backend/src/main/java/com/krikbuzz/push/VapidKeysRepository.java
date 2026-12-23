package com.krikbuzz.push;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface VapidKeysRepository extends MongoRepository<VapidKeys, String> {
}
