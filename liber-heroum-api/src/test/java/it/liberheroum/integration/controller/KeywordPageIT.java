package it.liberheroum.integration.controller;

import static org.assertj.core.api.Assertions.assertThat;

import com.jayway.jsonpath.JsonPath;
import it.liberheroum.integration.support.AbstractIntegrationTest;
import it.liberheroum.integration.support.TestJwt;
import it.liberheroum.integration.support.WithMockJwt;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@WithMockJwt
class KeywordPageIT extends AbstractIntegrationTest {

    private static final Instant LONG_AGO = Instant.parse("2020-01-01T00:00:00Z");

    private static String text(String value) {
        return "{\"type\":\"text\",\"text\":\"" + value + "\"}";
    }

    private static String keyword(String value) {
        return "{\"type\":\"text\",\"text\":\"" + value + "\",\"marks\":[{\"type\":\"keyword\"}]}";
    }

    private static String boldKeyword(String value) {
        return "{\"type\":\"text\",\"text\":\"" + value + "\",\"marks\":[{\"type\":\"bold\"},{\"type\":\"keyword\"}]}";
    }

    private static String paragraph(String... inlines) {
        return "{\"type\":\"paragraph\",\"content\":[" + String.join(",", inlines) + "]}";
    }

    private static String doc(String... blocks) {
        return "{\"type\":\"doc\",\"content\":[" + String.join(",", blocks) + "]}";
    }

    private UUID createPage(UUID diaryId, String content, RequestPostProcessor user) {
        MvcTestResult result = mvc.post().uri("/diaries/{diaryId}/pages", diaryId).with(user)
                .contentType(MediaType.APPLICATION_JSON).content("{\"content\":" + content + "}").exchange();
        return UUID.fromString(json(result, "$.id"));
    }

    private UUID createPage(UUID diaryId, String content) {
        return createPage(diaryId, content, CURRENT_USER);
    }

    private MvcTestResult updatePage(UUID pageId, String content) {
        long version = jdbc.queryForObject("select version from diary_page where id = ?", Long.class, pageId);
        return mvc.put().uri("/pages/{id}", pageId).contentType(MediaType.APPLICATION_JSON)
                .content("{\"content\":" + content + ",\"version\":" + version + "}").exchange();
    }

    private MvcTestResult search(String keyword) {
        return mvc.get().uri("/pages").param("keyword", keyword).exchange();
    }

    private static List<String> foundIds(MvcTestResult result) {
        return JsonPath.read(responseBody(result), "$.list[*].id");
    }

    private void setContentUpdatedAt(UUID pageId, Instant when) {
        jdbc.update("update diary_page set content_updated_at = ? where id = ?", Timestamp.from(when), pageId);
    }

    private Instant contentUpdatedAt(UUID pageId) {
        return jdbc.queryForObject("select content_updated_at from diary_page where id = ?", Timestamp.class, pageId).toInstant();
    }

    @Test
    void findAllDiaryPagesByKeyword_partOfKeyword_returnsPageWithDiaryCharacterAndDateOfText() {
        UUID diaryId = createDiaryWithOwner();
        createPage(diaryId, doc(paragraph(text("Nothing here"))));
        UUID pageId = createPage(diaryId, doc(paragraph(text("today "), keyword("5 March 1999"), text(": we left"))));
        setContentUpdatedAt(pageId, LONG_AGO);

        MvcTestResult result = search("march 19");

        assertThat(result).bodyJson().extractingPath("$.list").isEqualTo(List.of(Map.of(
                "id", pageId.toString(), "pageNumber", 2, "contentUpdatedAt", "2020-01-01T00:00:00Z",
                "diaryId", diaryId.toString(), "diaryTitle", "Chapter one", "characterName", "Aragorn")));
    }

    @Test
    void findAllDiaryPagesByKeyword_textOutsideTheKeyword_findsNothing() {
        UUID diaryId = createDiaryWithOwner();
        createPage(diaryId, doc(paragraph(text("5 "), keyword("March"), text(" 1999"))));

        MvcTestResult result = search("1999");

        assertThat(foundIds(result)).isEmpty();
    }

    @Test
    void findAllDiaryPagesByKeyword_keywordPartlyBold_findsWholePhrase() {
        UUID diaryId = createDiaryWithOwner();
        UUID pageId = createPage(diaryId, doc(paragraph(keyword("5 "), boldKeyword("March"), keyword(" 1999"))));

        MvcTestResult result = search("5 March 1999");

        assertThat(foundIds(result)).containsExactly(pageId.toString());
    }

    @ParameterizedTest
    @ValueSource(strings = {"BreeMarch", "Bree March"})
    void findAllDiaryPagesByKeyword_phraseAcrossTwoKeywords_findsNothing(String phrase) {
        UUID diaryId = createDiaryWithOwner();
        createPage(diaryId, doc(paragraph(keyword("Bree"), text(" "), keyword("March")), paragraph(keyword("Bree")), paragraph(keyword("March"))));

        MvcTestResult result = search(phrase);

        assertThat(foundIds(result)).isEmpty();
    }

    @Test
    void findAllDiaryPagesByKeyword_keywordInsideNestedList_findsPageOnce() {
        UUID diaryId = createDiaryWithOwner();
        String nested = "{\"type\":\"bulletList\",\"content\":[{\"type\":\"listItem\",\"content\":[" + paragraph(keyword("Bree")) + "]}]}";
        UUID pageId = createPage(diaryId, doc("{\"type\":\"blockquote\",\"content\":[" + nested + "]}", paragraph(keyword("Bree"))));

        MvcTestResult result = search("bree");

        assertThat(foundIds(result)).containsExactly(pageId.toString());
    }

    @ParameterizedTest
    @CsvSource({"100%,100% sure,1000 orcs", "a_b,a_b,axb", "a\\b,a\\\\b,ab"})
    void findAllDiaryPagesByKeyword_likeWildcards_areSearchedLiterally(String searched, String matching, String other) {
        UUID diaryId = createDiaryWithOwner();
        UUID pageId = createPage(diaryId, doc(paragraph(keyword(matching))));
        createPage(diaryId, doc(paragraph(keyword(other))));

        MvcTestResult result = search(searched);

        assertThat(foundIds(result)).containsExactly(pageId.toString());
    }

    @Test
    void findAllDiaryPagesByKeyword_keywordRemovedFromPage_noLongerFindsIt() {
        UUID diaryId = createDiaryWithOwner();
        UUID pageId = createPage(diaryId, doc(paragraph(keyword("Bree"))));
        updatePage(pageId, doc(paragraph(text("Bree"))));

        MvcTestResult result = search("Bree");

        assertThat(foundIds(result)).isEmpty();
    }

    @Test
    void findAllDiaryPagesByKeyword_severalDiaries_returnsPagesFromTheMostRecentText() {
        createPremiumAppUser();
        UUID first = createPage(createDiary(createGameCharacter("Aragorn"), "North"), doc(paragraph(keyword("Bree"))));
        UUID second = createPage(createDiary(createGameCharacter("Frodo"), "South"), doc(paragraph(keyword("Bree"))));
        setContentUpdatedAt(second, LONG_AGO);

        MvcTestResult result = search("Bree");

        assertThat(foundIds(result)).containsExactly(first.toString(), second.toString());
    }

    @Test
    void findAllDiaryPagesByKeyword_diaryId_searchesOnlyThatDiary() {
        createAppUser();
        UUID characterId = createGameCharacter("Aragorn");
        UUID diaryId = createDiary(characterId, "North");
        UUID pageId = createPage(diaryId, doc(paragraph(keyword("Bree"))));
        createPage(createDiary(characterId, "South"), doc(paragraph(keyword("Bree"))));

        MvcTestResult result = mvc.get().uri("/pages").param("keyword", "Bree").param("diaryId", diaryId.toString()).exchange();

        assertThat(foundIds(result)).containsExactly(pageId.toString());
    }

    @ParameterizedTest
    @CsvSource({"1,2", "2,1", "3,0"})
    void findAllDiaryPagesByKeyword_pagination_returnsRequestedSliceAndTotal(int page, int expected) {
        UUID diaryId = createDiaryWithOwner();
        createPage(diaryId, doc(paragraph(keyword("Bree"))));
        createPage(diaryId, doc(paragraph(keyword("Bree"))));
        createPage(diaryId, doc(paragraph(keyword("Bree"))));

        MvcTestResult result = mvc.get().uri("/pages").param("keyword", "Bree").param("size", "2").param("page", String.valueOf(page)).exchange();

        assertThat(foundIds(result)).hasSize(expected);
        assertThat(result).bodyJson().extractingPath("$['totalRows','totalPages','page']")
                .isEqualTo(Map.of("totalRows", 3, "totalPages", 2, "page", page));
    }

    @Test
    void findAllDiaryPagesByKeyword_pageOfOtherUser_isNotFound() {
        createDiaryWithOwner();
        RequestPostProcessor other = TestJwt.otherUser();
        createPage(createDiaryWithOwner(other), doc(paragraph(keyword("Bree"))), other);

        MvcTestResult result = search("Bree");

        assertThat(foundIds(result)).isEmpty();
    }

    @Test
    void findAllDiaryPagesByKeyword_diaryOfOtherUser_returnsNotFound() {
        createDiaryWithOwner();
        RequestPostProcessor other = TestJwt.otherUser();
        UUID otherDiary = createDiaryWithOwner(other);
        createPage(otherDiary, doc(paragraph(keyword("Bree"))), other);

        MvcTestResult result = mvc.get().uri("/pages").param("keyword", "Bree").param("diaryId", otherDiary.toString()).exchange();

        assertThat(result).hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void findAllDiaryKeywordsByDiary_sameKeywordOnMorePagesAndCases_returnsItOnceWithItsPagesInAlphabeticalOrder() {
        UUID diaryId = createDiaryWithOwner();
        createPage(diaryId, doc(paragraph(keyword("Rivendell"), text(" and "), keyword("Bree"), text(" again "), keyword("bree"))));
        createPage(diaryId, doc(paragraph(text("Nothing here"))));
        createPage(diaryId, doc(paragraph(keyword("Aragorn"), text(" in "), keyword(" BREE "))));

        MvcTestResult result = mvc.get().uri("/diaries/{diaryId}/keywords", diaryId).exchange();

        assertThat(result).bodyJson().extractingPath("$.list").isEqualTo(List.of(
                Map.of("keyword", "Aragorn", "pageNumbers", List.of(3)),
                Map.of("keyword", "Bree", "pageNumbers", List.of(1, 3)),
                Map.of("keyword", "Rivendell", "pageNumbers", List.of(1))));
    }

    @Test
    void findAllDiaryKeywordsByDiary_partOfKeyword_returnsOnlyMatchingKeywordsOfThatDiary() {
        createAppUser();
        UUID characterId = createGameCharacter("Aragorn");
        UUID diaryId = createDiary(characterId, "North");
        createPage(diaryId, doc(paragraph(keyword("5 March 1999"), text(" in "), keyword("Bree"))));
        createPage(createDiary(characterId, "South"), doc(paragraph(keyword("marching"))));

        MvcTestResult result = mvc.get().uri("/diaries/{diaryId}/keywords", diaryId).param("keyword", " MARCH ").exchange();

        assertThat(result).bodyJson().extractingPath("$.list")
                .isEqualTo(List.of(Map.of("keyword", "5 March 1999", "pageNumbers", List.of(1))));
    }

    @ParameterizedTest
    @CsvSource({"1,2", "2,1", "3,0"})
    void findAllDiaryKeywordsByDiary_pagination_returnsRequestedSliceAndTotal(int page, int expected) {
        UUID diaryId = createDiaryWithOwner();
        createPage(diaryId, doc(paragraph(keyword("Bree")), paragraph(keyword("Moria")), paragraph(keyword("Shire"))));

        MvcTestResult result = mvc.get().uri("/diaries/{diaryId}/keywords", diaryId).param("size", "2").param("page", String.valueOf(page)).exchange();

        assertThat(JsonPath.<List<String>>read(responseBody(result), "$.list[*].keyword")).hasSize(expected);
        assertThat(result).bodyJson().extractingPath("$['totalRows','totalPages','page']")
                .isEqualTo(Map.of("totalRows", 3, "totalPages", 2, "page", page));
    }

    @Test
    void findAllDiaryKeywordsByDiary_diaryOfOtherUser_returnsNotFound() {
        createDiaryWithOwner();
        RequestPostProcessor other = TestJwt.otherUser();
        UUID otherDiary = createDiaryWithOwner(other);
        createPage(otherDiary, doc(paragraph(keyword("Bree"))), other);

        MvcTestResult result = mvc.get().uri("/diaries/{diaryId}/keywords", otherDiary).exchange();

        assertThat(result).hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void updateDiaryPage_newText_updatesDateOfText() {
        UUID pageId = createPage(createDiaryWithOwner(), doc(paragraph(text("Draft"))));
        setContentUpdatedAt(pageId, LONG_AGO);

        updatePage(pageId, doc(paragraph(text("Final"))));

        assertThat(contentUpdatedAt(pageId)).isAfter(LONG_AGO);
    }

    @Test
    void saveDiaryPages_movedAndWrittenPage_updatesDateOfTextOnlyOfTheWrittenOne() {
        UUID diaryId = createDiaryWithOwner();
        UUID written = createPage(diaryId, doc(paragraph(text("One"))));
        UUID moved = createPage(diaryId, doc(paragraph(text("Two"))));
        setContentUpdatedAt(written, LONG_AGO);
        setContentUpdatedAt(moved, LONG_AGO);
        String page = "{\"id\":\"%s\",\"version\":1,\"moved\":%s,\"content\":" + doc(paragraph(text("New"))) + "}";

        MvcTestResult result = mvc.patch().uri("/diaries/{diaryId}/pages", diaryId).contentType(MediaType.APPLICATION_JSON)
                .content("{\"pageCount\":2,\"added\":[],\"updated\":[" + page.formatted(written, false) + "," + page.formatted(moved, true) + "]}")
                .exchange();

        assertThat(result).hasStatusOk();
        assertThat(contentUpdatedAt(written)).isAfter(LONG_AGO);
        assertThat(contentUpdatedAt(moved)).isEqualTo(LONG_AGO);
    }

    @Test
    void deleteDiaryPage_followingPageRenumbered_keepsItsDateOfTextAndUpdatesAudit() {
        UUID diaryId = createDiaryWithOwner();
        UUID first = createPage(diaryId, doc(paragraph(text("One"))));
        UUID second = createPage(diaryId, doc(paragraph(text("Two"))));
        jdbc.update("update diary_page set updated_at = ?, content_updated_at = ? where id = ?",
                Timestamp.from(LONG_AGO), Timestamp.from(LONG_AGO), second);

        mvc.delete().uri("/pages/{id}", first).exchange();

        assertThat(contentUpdatedAt(second)).isEqualTo(LONG_AGO);
        assertThat(jdbc.queryForObject("select updated_at from diary_page where id = ?", Timestamp.class, second).toInstant()).isAfter(LONG_AGO);
    }
}
