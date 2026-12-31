package it.liberheroum.services;

import io.ebean.Database;
import io.ebean.SqlQuery;
import it.liberheroum.dto.PagedResultDTO;
import it.liberheroum.dto.diary_page.BaseDiaryKeywordDTO;
import it.liberheroum.dto.diary_page.BaseKeywordPageDTO;
import it.liberheroum.dto.search.DiaryKeywordSearchRequest;
import it.liberheroum.dto.search.KeywordPageSearchRequest;
import it.liberheroum.security.JwtInspector;
import lombok.RequiredArgsConstructor;
import org.apache.commons.lang3.StringUtils;
import org.springframework.stereotype.Service;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class KeywordPageService {

    private static final String FOUND_PAGES = """
            with found as (
              select p.id, p.page_number, p.content_updated_at, d.id as diary_id, d.title as diary_title, c.name as character_name
              from diary_page p
              join diary d on d.id = p.diary_id
              join game_character c on c.id = d.character_id
              join app_user u on u.id = c.owner_id
              where u.subject = :subject and p.keywords ilike :keyword""";
    private static final String IN_DIARY = " and d.id = :diaryId";
    // The total and the results in one round trip: the row with the total is there even when the page of results is empty.
    private static final String PAGE_WITH_TOTAL = """
            )
            select t.total, f.* from (select count(*) as total from found) t
            left join (select * from found order by content_updated_at desc, id limit :size offset :offset) f on true
            order by f.content_updated_at desc, f.id""";

    // One row per keyword: a keyword written with different cases is one, with the spelling of the first time.
    private static final String DIARY_KEYWORDS = """
            with written as (
              select btrim(k.keyword) as keyword, p.page_number, k.position
              from diary_page p
              join diary d on d.id = p.diary_id
              join game_character c on c.id = d.character_id
              join app_user u on u.id = c.owner_id
              cross join lateral string_to_table(p.keywords, E'\\n') with ordinality as k(keyword, position)
              where p.diary_id = :diaryId and u.subject = :subject
            ), found as (
              select (array_agg(keyword order by page_number, position))[1] as keyword,
                     array_agg(distinct page_number order by page_number) as page_numbers
              from written where keyword <> '' and keyword ilike :keyword group by lower(keyword)
            )
            select t.total, f.* from (select count(*) as total from found) t
            left join (select * from found order by keyword collate "it-x-icu" limit :size offset :offset) f on true
            order by f.keyword collate "it-x-icu"
            """;

    private final Database database;
    private final JwtInspector jwtInspector;
    private final ResourceAccessGuard accessGuard;

    public PagedResultDTO<BaseKeywordPageDTO> findAllDiaryPagesByKeyword(KeywordPageSearchRequest request) {
        UUID diaryId = request.getDiaryId() == null ? null : accessGuard.getDiaryByIdAndOwner(request.getDiaryId()).getId();
        SqlQuery query = database.sqlQuery(FOUND_PAGES + (diaryId == null ? "" : IN_DIARY) + PAGE_WITH_TOTAL)
                .setLabel("findAllDiaryPagesByKeyword")
                .setParameter("subject", jwtInspector.getSubject())
                .setParameter("keyword", "%" + escapeLike(request.getKeyword().trim()) + "%")
                .setParameter("size", request.getSize())
                .setParameter("offset", (request.getPage() - 1L) * request.getSize());
        if (diaryId != null) {
            query.setParameter("diaryId", diaryId);
        }
        List<Row> rows = query.mapTo((resultSet, rowNumber) -> toRow(resultSet)).findList();
        List<BaseKeywordPageDTO> pages = rows.stream().map(Row::page).filter(Objects::nonNull).toList();
        return PagedResultDTO.of(pages, rows.getFirst().total(), request.getPage(), request.getSize());
    }

    public PagedResultDTO<BaseDiaryKeywordDTO> findAllDiaryKeywordsByDiary(UUID diaryId, DiaryKeywordSearchRequest request) {
        accessGuard.getDiaryByIdAndOwner(diaryId);
        List<KeywordRow> rows = database.sqlQuery(DIARY_KEYWORDS)
                .setLabel("findAllDiaryKeywordsByDiary")
                .setParameter("keyword", "%" + escapeLike(StringUtils.trimToEmpty(request.getKeyword())) + "%")
                .setParameter("diaryId", diaryId)
                .setParameter("subject", jwtInspector.getSubject())
                .setParameter("size", request.getSize())
                .setParameter("offset", (request.getPage() - 1L) * request.getSize())
                .mapTo((resultSet, rowNumber) -> toKeywordRow(resultSet)).findList();
        List<BaseDiaryKeywordDTO> keywords = rows.stream().map(KeywordRow::keyword).filter(Objects::nonNull).toList();
        return PagedResultDTO.of(keywords, rows.getFirst().total(), request.getPage(), request.getSize());
    }

    private static KeywordRow toKeywordRow(ResultSet row) throws SQLException {
        int total = row.getInt("total");
        String keyword = row.getString("keyword");
        if (keyword == null) {
            return new KeywordRow(total, null);
        }
        return new KeywordRow(total, new BaseDiaryKeywordDTO(keyword, List.of((Short[]) row.getArray("page_numbers").getArray())));
    }

    private static Row toRow(ResultSet row) throws SQLException {
        int total = row.getInt("total");
        UUID id = row.getObject("id", UUID.class);
        if (id == null) {
            return new Row(total, null);
        }
        return new Row(total, new BaseKeywordPageDTO(id, row.getShort("page_number"),
                row.getObject("content_updated_at", OffsetDateTime.class).toInstant(),
                row.getObject("diary_id", UUID.class), row.getString("diary_title"), row.getString("character_name")));
    }

    private static String escapeLike(String text) {
        return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private record Row(int total, BaseKeywordPageDTO page) {
    }

    private record KeywordRow(int total, BaseDiaryKeywordDTO keyword) {
    }
}
