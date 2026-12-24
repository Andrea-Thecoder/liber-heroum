package it.liberheroum.unit.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import it.liberheroum.config.AppUserConfig;
import it.liberheroum.config.CharacterBackgroundConfig;
import it.liberheroum.config.PlanLimitsConfig;
import it.liberheroum.config.DiaryPageConfig;
import it.liberheroum.config.FeedbackConfig;
import it.liberheroum.config.KeycloakAdminConfig;
import it.liberheroum.config.StorageConfig;
import it.liberheroum.config.SupabaseConfig;
import it.liberheroum.security.IdentityProviderAdmin;
import it.liberheroum.security.KeycloakIdentityProvider;
import it.liberheroum.security.SupabaseIdentityProvider;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;

import java.util.List;
import org.springframework.util.unit.DataSize;
import java.time.Duration;

class ConfigValidationTest {

    private static final String[] VALID_STORAGE = {
            "app.storage.endpoint=http://localhost:8333",
            "app.storage.access-key=admin",
            "app.storage.secret-key=secret",
            "app.storage.bucket=diary-documents"};

    @Configuration
    @EnableConfigurationProperties(StorageConfig.class)
    static class StorageProperties {
    }

    @Configuration
    @EnableConfigurationProperties(DiaryPageConfig.class)
    static class DiaryProperties {
    }

    @Configuration
    @EnableConfigurationProperties(AppUserConfig.class)
    static class UserProperties {
    }

    @Configuration
    @EnableConfigurationProperties(PlanLimitsConfig.class)
    static class PlanLimitsProperties {
    }

    @Configuration
    @EnableConfigurationProperties(CharacterBackgroundConfig.class)
    static class CharacterBackgroundProperties {
    }

    @Configuration
    @EnableConfigurationProperties(FeedbackConfig.class)
    static class FeedbackProperties {
    }

    @Configuration
    @EnableConfigurationProperties(KeycloakAdminConfig.class)
    static class KeycloakAdminProperties {
    }

    private static final String[] VALID_KEYCLOAK_ADMIN = {
            "app.keycloak-admin.server-url=http://localhost:8180",
            "app.keycloak-admin.realm=liber-heroum-dev",
            "app.keycloak-admin.client-id=liber-heroum-backend-admin",
            "app.keycloak-admin.client-secret=secret"};

    private ApplicationContextRunner keycloakAdminRunner(String... extra) {
        return new ApplicationContextRunner().withUserConfiguration(KeycloakAdminProperties.class)
                .withPropertyValues(VALID_KEYCLOAK_ADMIN).withPropertyValues(extra);
    }

    private static final String[] VALID_SUPABASE = {
            "app.identity-provider=supabase",
            "app.supabase.url=http://localhost:54321",
            "app.supabase.secret-key=secret"};

    private ApplicationContextRunner identityProviderRunner(String... values) {
        return new ApplicationContextRunner()
                .withUserConfiguration(KeycloakAdminConfig.class, KeycloakIdentityProvider.class,
                        SupabaseConfig.class, SupabaseIdentityProvider.class, IdentityProviderProperties.class)
                .withPropertyValues(values);
    }

    @Configuration
    @EnableConfigurationProperties
    static class IdentityProviderProperties {
    }

    private ApplicationContextRunner feedbackRunner(String... values) {
        return new ApplicationContextRunner().withUserConfiguration(FeedbackProperties.class).withPropertyValues(values);
    }

    private ApplicationContextRunner userRunner(String... values) {
        return new ApplicationContextRunner().withUserConfiguration(UserProperties.class).withPropertyValues(values);
    }

    private ApplicationContextRunner storageRunner(String... extra) {
        return new ApplicationContextRunner().withUserConfiguration(StorageProperties.class)
                .withPropertyValues(VALID_STORAGE).withPropertyValues(extra);
    }

    private ApplicationContextRunner diaryRunner(String... values) {
        return new ApplicationContextRunner().withUserConfiguration(DiaryProperties.class).withPropertyValues(values);
    }

    private ApplicationContextRunner characterBackgroundRunner(String... values) {
        return new ApplicationContextRunner().withUserConfiguration(CharacterBackgroundProperties.class).withPropertyValues(values);
    }

    private ApplicationContextRunner planLimitsRunner(String... values) {
        return new ApplicationContextRunner().withUserConfiguration(PlanLimitsProperties.class).withPropertyValues(values);
    }

    @Test
    void startup_validStorageConfig_succeeds() {
        storageRunner("app.storage.url-expiry=5m", "app.storage.max-file-size=5MB")
                .run(context -> assertThat(context).hasNotFailed());
    }

    @Test
    void startup_orphanCleanupEveryNight_succeeds() {
        storageRunner("app.storage.orphan-cleanup-cron=0 0 3 * * *", "app.storage.orphan-cleanup-zone=Europe/Rome",
                "app.storage.orphan-min-age=1h").run(context -> assertThat(context).hasNotFailed());
    }

    @Test
    void startup_orphanCleanupTurnedOff_succeeds() {
        storageRunner("app.storage.orphan-cleanup-enabled=false").run(context -> assertThat(context).hasNotFailed());
    }

    @Test
    void startup_invalidOrphanCleanupCron_fails() {
        storageRunner("app.storage.orphan-cleanup-cron=every night").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_orphanMinAgeUnderOneHour_fails() {
        storageRunner("app.storage.orphan-min-age=59m").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_validDiaryConfig_succeeds() {
        diaryRunner("app.diary.max-page-content-depth=50").run(context -> assertThat(context).hasNotFailed());
    }

    @Test
    void startup_negativeMaxFileSize_fails() {
        storageRunner("app.storage.max-file-size=-1MB").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_zeroUrlExpiry_fails() {
        storageRunner("app.storage.url-expiry=0s").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_urlExpiryOverSevenDays_fails() {
        storageRunner("app.storage.url-expiry=8d").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_zeroPageContentDepth_fails() {
        diaryRunner("app.diary.max-page-content-depth=0").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_missingBucket_fails() {
        new ApplicationContextRunner().withUserConfiguration(StorageProperties.class)
                .withPropertyValues("app.storage.endpoint=http://localhost:8333", "app.storage.access-key=admin", "app.storage.secret-key=secret")
                .run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_validUserConfig_succeeds() {
        userRunner("app.user.max-settings-size=10KB", "app.user.delete-max-auth-age=5m", "app.user.export-max-auth-age=5m")
                .run(context -> assertThat(context).hasNotFailed());
    }

    @Test
    void startup_negativeDeleteMaxAuthAge_fails() {
        userRunner("app.user.delete-max-auth-age=-1m").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_zeroMaxSettingsSize_fails() {
        userRunner("app.user.max-settings-size=0B").run(context -> assertThat(context).hasFailed());
    }

    @ParameterizedTest
    @ValueSource(strings = {"endpoint", "access-key", "secret-key"})
    void startup_blankStorageCredential_fails(String key) {
        storageRunner("app.storage." + key + "=").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_zeroMaxFileSize_fails() {
        storageRunner("app.storage.max-file-size=0B").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_urlExpiryExactlySevenDays_succeeds() {
        storageRunner("app.storage.url-expiry=7d").run(context -> assertThat(context).hasNotFailed());
    }

    @Test
    void startup_urlExpirySevenDaysAndOneSecond_fails() {
        storageRunner("app.storage.url-expiry=604801s").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_zeroMaxPageContentSize_fails() {
        diaryRunner("app.diary.max-page-content-size=0B").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_validCharacterBackgroundConfig_succeeds() {
        characterBackgroundRunner("app.character-background.max-text-length=50000", "app.character-background.max-content-size=300KB")
                .run(context -> assertThat(context).hasNotFailed());
    }

    @Test
    void startup_noCharacterBackgroundConfig_usesDefaults() {
        characterBackgroundRunner().run(context -> assertThat(context.getBean(CharacterBackgroundConfig.class))
                .extracting(CharacterBackgroundConfig::getMaxTextLength).isEqualTo(50_000));
    }

    @Test
    void startup_zeroMaxBackgroundTextLength_fails() {
        characterBackgroundRunner("app.character-background.max-text-length=0").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_zeroMaxBackgroundContentSize_fails() {
        characterBackgroundRunner("app.character-background.max-content-size=0B").run(context -> assertThat(context).hasFailed());
    }

    @ParameterizedTest
    @ValueSource(strings = {"app.user.export-max-auth-age=0s", "app.user.export-max-auth-age=-1m"})
    void startup_exportMaxAuthAgeNotPositive_fails(String property) {
        userRunner(property).run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_zeroDeleteMaxAuthAge_fails() {
        userRunner("app.user.delete-max-auth-age=0s").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_zeroMaxPdfFileSize_fails() {
        storageRunner("app.storage.max-pdf-file-size=0B").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_negativeMaxPdfFileSize_fails() {
        storageRunner("app.storage.max-pdf-file-size=-1MB").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_validMaxPdfFileSize_succeeds() {
        storageRunner("app.storage.max-pdf-file-size=10MB").run(context -> assertThat(context).hasNotFailed());
    }

    @Test
    void startup_validPlanLimitsConfig_succeeds() {
        planLimitsRunner("app.plan.free.max-characters=3", "app.plan.free.max-diaries-per-character=3", "app.plan.free.max-sheets-per-character=1",
                "app.plan.premium.max-sheets-per-character=10").run(context -> assertThat(context).hasNotFailed());
    }

    @Test
    void startup_noPlanLimitsConfig_usesDefaultsWithUnlimitedPremium() {
        planLimitsRunner().run(context -> {
            PlanLimitsConfig config = context.getBean(PlanLimitsConfig.class);
            assertThat(List.of(config.getFree(), config.getPremium()))
                    .extracting(PlanLimitsConfig.Limits::getMaxCharacters, PlanLimitsConfig.Limits::getMaxDiariesPerCharacter,
                            PlanLimitsConfig.Limits::getMaxSheetsPerCharacter, PlanLimitsConfig.Limits::getMaxStorage)
                    .containsExactly(tuple(3, 3, 1, DataSize.ofMegabytes(100)), tuple(null, null, 10, DataSize.ofGigabytes(5)));
        });
    }

    @Test
    void startup_configuredFreeLimits_overrideDefaults() {
        planLimitsRunner("app.plan.free.max-characters=5", "app.plan.free.max-diaries-per-character=7", "app.plan.free.max-sheets-per-character=2")
                .run(context -> assertThat(context.getBean(PlanLimitsConfig.class).getFree())
                        .extracting(PlanLimitsConfig.Limits::getMaxCharacters, PlanLimitsConfig.Limits::getMaxDiariesPerCharacter,
                                PlanLimitsConfig.Limits::getMaxSheetsPerCharacter)
                        .containsExactly(5, 7, 2));
    }

    @ParameterizedTest
    @ValueSource(strings = {"app.plan.free.max-characters=0", "app.plan.free.max-diaries-per-character=-1",
            "app.plan.free.max-sheets-per-character=0", "app.plan.premium.max-sheets-per-character=-1",
            "app.plan.free.max-storage=0B", "app.plan.premium.max-storage=-1MB"})
    void startup_nonPositivePlanLimit_fails(String value) {
        planLimitsRunner(value).run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_validFeedbackConfig_succeeds() {
        feedbackRunner("app.feedback.bucket=feedback-documents", "app.feedback.max-files=3", "app.feedback.max-total-file-size=5MB",
                "app.feedback.max-technical-info-size=2KB", "app.feedback.timezone=Europe/Rome")
                .run(context -> assertThat(context).hasNotFailed());
    }

    @Test
    void startup_noFeedbackConfig_usesDefaultTimezone() {
        feedbackRunner().run(context -> assertThat(context.getBean(FeedbackConfig.class).getTimezone().getId()).isEqualTo("Europe/Rome"));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "app.feedback.bucket= ",
            "app.feedback.max-files=0",
            "app.feedback.max-total-file-size=0B",
            "app.feedback.max-total-file-size=-1MB",
            "app.feedback.max-technical-info-size=0B",
            "app.feedback.timezone=Mars/Olympus"})
    void startup_invalidFeedbackValue_fails(String value) {
        feedbackRunner(value).run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_storageWithoutCreateBuckets_createsBucketsByDefault() {
        storageRunner().run(context -> assertThat(context.getBean(StorageConfig.class).isCreateBuckets()).isTrue());
    }

    @Test
    void startup_validKeycloakAdminConfig_succeeds() {
        keycloakAdminRunner().run(context -> assertThat(context).hasNotFailed());
    }

    @ParameterizedTest
    @ValueSource(strings = {"server-url", "realm", "client-id", "client-secret"})
    void startup_blankKeycloakAdminSetting_fails(String key) {
        keycloakAdminRunner("app.keycloak-admin." + key + "=").run(context -> assertThat(context).hasFailed());
    }

    @ParameterizedTest
    @ValueSource(strings = {"server-url", "realm", "client-id", "client-secret"})
    void startup_missingKeycloakAdminSetting_fails(String key) {
        String prefix = "app.keycloak-admin." + key + "=";
        String[] others = java.util.Arrays.stream(VALID_KEYCLOAK_ADMIN).filter(value -> !value.startsWith(prefix)).toArray(String[]::new);

        new ApplicationContextRunner().withUserConfiguration(KeycloakAdminProperties.class).withPropertyValues(others)
                .run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_negativeKeycloakDeleteRetries_fails() {
        keycloakAdminRunner("app.keycloak-admin.delete-retries=-1").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_zeroKeycloakDeleteRetries_succeeds() {
        keycloakAdminRunner("app.keycloak-admin.delete-retries=0").run(context -> assertThat(context).hasNotFailed());
    }

    @Test
    void startup_zeroKeycloakDeleteRetryInitialDelay_fails() {
        keycloakAdminRunner("app.keycloak-admin.delete-retry-initial-delay=0ms").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startup_oneMillisecondKeycloakDeleteRetryInitialDelay_succeeds() {
        keycloakAdminRunner("app.keycloak-admin.delete-retry-initial-delay=1ms").run(context -> assertThat(context).hasNotFailed());
    }

    @Test
    void startup_keycloakAdminWithoutRetrySettings_usesThreeRetries() {
        keycloakAdminRunner().run(context -> assertThat(context.getBean(KeycloakAdminConfig.class).getDeleteRetries()).isEqualTo(3));
    }

    @Test
    void startup_keycloakAdminWithoutRetrySettings_usesHalfSecondInitialDelay() {
        keycloakAdminRunner().run(context -> assertThat(context.getBean(KeycloakAdminConfig.class).getDeleteRetryInitialDelay())
                .isEqualTo(Duration.ofMillis(500)));
    }

    @Test
    void startup_withoutIdentityProvider_usesKeycloak() {
        identityProviderRunner(VALID_KEYCLOAK_ADMIN).run(context ->
                assertThat(context.getBean(IdentityProviderAdmin.class)).isInstanceOf(KeycloakIdentityProvider.class));
    }

    @Test
    void startup_supabaseIdentityProvider_usesSupabaseWithoutKeycloakSettings() {
        identityProviderRunner(VALID_SUPABASE).run(context ->
                assertThat(context.getBean(IdentityProviderAdmin.class)).isInstanceOf(SupabaseIdentityProvider.class));
    }

    @ParameterizedTest
    @ValueSource(strings = {"url=", "secret-key=", "timeout=0ms", "delete-retries=-1", "delete-retry-initial-delay=0ms"})
    void startup_invalidSupabaseSetting_fails(String setting) {
        identityProviderRunner(VALID_SUPABASE).withPropertyValues("app.supabase." + setting)
                .run(context -> assertThat(context).hasFailed());
    }
}
