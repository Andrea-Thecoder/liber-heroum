package it.liberheroum.integration.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.SoftAssertions.assertSoftly;

import it.liberheroum.config.PlanLimitsConfig;
import it.liberheroum.integration.support.AbstractIntegrationTest;
import it.liberheroum.integration.support.ConcurrentCalls;
import it.liberheroum.integration.support.TestJwt;
import it.liberheroum.integration.support.WithMockJwt;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@WithMockJwt
class StorageLimitIT extends AbstractIntegrationTest {

    private static final String INSERT_DOCUMENT = "insert into document (id, size, created_at, updated_at, version, name, mime_type, "
            + "bucket, object_key, created_by, updated_by) values (?, ?, now(), now(), 1, 'big.png', 'image/png', 'bucket', 'key', 'test', 'test')";

    @Autowired
    private PlanLimitsConfig planLimits;

    private static RequestPostProcessor currentUser() {
        return TestJwt.as(TestJwt.USER_SUBJECT, TestJwt.USER_EMAIL, "user");
    }

    private long freeLimit() {
        return planLimits.getFree().getMaxStorage().toBytes();
    }

    private void giveProfileImageOfSize(UUID appUserId, long size) {
        UUID documentId = UUID.randomUUID();
        jdbc.update(INSERT_DOCUMENT, documentId, size);
        jdbc.update("update app_user set avatar_document_id = ? where id = ?", documentId, appUserId);
    }

    private MvcTestResult putCharacterAvatar(UUID characterId) {
        return mvc.put().uri("/characters/{id}/avatar", characterId).with(currentUser()).multipart().file(pngFile("avatar.png")).exchange();
    }

    @Test
    void getAppUserBySubject_userWithProfileImage_returnsUsedStorageAndLimitOfThePlan() {
        createAppUser();
        mvc.put().uri("/me/avatar").multipart().file(pngFile("me.png")).exchange();

        MvcTestResult result = mvc.get().uri("/me").exchange();

        assertSoftly(softly -> {
            softly.assertThat(json(result, "$.storageUsedBytes")).isEqualTo(String.valueOf(PNG.length));
            softly.assertThat(json(result, "$.storageLimitBytes")).isEqualTo(String.valueOf(freeLimit()));
        });
    }

    @Test
    void updateGameCharacterAvatar_notEnoughStorageLeft_returnsBadRequestAndStoresNothing() throws Exception {
        UUID appUserId = createAppUser();
        UUID characterId = createGameCharacter("Aragorn");
        giveProfileImageOfSize(appUserId, freeLimit() - PNG.length + 1);

        MvcTestResult result = putCharacterAvatar(characterId);

        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST).bodyJson().extractingPath("$.violations[0].message")
                .isEqualTo("Storage limit reached (100 MB)");
        int storedFiles = storedObjectKeys().size();
        assertSoftly(softly -> {
            softly.assertThat(countRows("document")).isEqualTo(1);
            softly.assertThat(storedFiles).isEqualTo(0);
        });
    }

    @Test
    void updateGameCharacterAvatar_filesOfOtherUserAtTheLimit_returnsOk() {
        UUID otherUserId = createAppUser(TestJwt.otherUser());
        giveProfileImageOfSize(otherUserId, freeLimit());
        createAppUser();
        UUID characterId = createGameCharacter("Aragorn");

        assertThat(putCharacterAvatar(characterId)).hasStatusOk();
    }

    @Test
    void updateAppUserAvatar_smallerImageWhenTheStorageIsFull_returnsOk() {
        UUID appUserId = createAppUser();
        giveProfileImageOfSize(appUserId, freeLimit());

        assertThat(mvc.put().uri("/me/avatar").multipart().file(pngFile("smaller.png"))).hasStatusOk();
    }

    @Test
    void createCharacterSheet_premiumUserOverTheFreeStorage_returnsCreated() {
        UUID appUserId = createPremiumAppUser();
        UUID characterId = createGameCharacter("Aragorn");
        giveProfileImageOfSize(appUserId, freeLimit());

        assertThat(mvc.post().uri("/characters/{id}/sheets", characterId).multipart().file(pdfFile("sheet.pdf")).param("title", "Level 1"))
                .hasStatus(HttpStatus.CREATED);
    }

    @Test
    void updateGameCharacterAvatar_parallelUploadsWithRoomForOne_storeOnlyOne() {
        UUID appUserId = createAppUser();
        List<UUID> characters = List.of(createGameCharacter("Aragorn"), createGameCharacter("Legolas"));
        giveProfileImageOfSize(appUserId, freeLimit() - PNG.length);

        ConcurrentCalls.fireAtOnce(2, index -> putCharacterAvatar(characters.get(index)));

        assertThat(countRows("document")).isEqualTo(2);
    }
}
