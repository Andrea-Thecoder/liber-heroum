package it.liberheroum.services;

import io.ebean.Database;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
@RequiredArgsConstructor
public class StorageUsage {

    private static final String USED_BYTES = """
            select coalesce(sum(d.size), 0) from document d where d.id in (
              select u.avatar_document_id from app_user u where u.id = :appUserId
              union all select c.avatar_document_id from game_character c where c.owner_id = :appUserId
              union all select di.cover_document_id from diary di join game_character c on c.id = di.character_id where c.owner_id = :appUserId
              union all select s.document_id from character_sheet s join game_character c on c.id = s.character_id where c.owner_id = :appUserId
            )""";

    private final Database database;

    public long usedBytes(UUID appUserId) {
        Long used = database.sqlQuery(USED_BYTES)
                .setLabel("usedBytes")
                .setParameter("appUserId", appUserId)
                .mapToScalar(Long.class)
                .findOne();
        return used == null ? 0 : used;
    }
}
