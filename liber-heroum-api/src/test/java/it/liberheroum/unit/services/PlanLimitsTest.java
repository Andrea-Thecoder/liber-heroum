package it.liberheroum.unit.services;

import static it.liberheroum.unit.support.QueryStub.stubFind;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.Mockito.when;

import io.ebean.Database;
import it.liberheroum.config.PlanLimitsConfig;
import it.liberheroum.exception.ServiceException;
import it.liberheroum.model.AppUser;
import it.liberheroum.model.CharacterSheet;
import it.liberheroum.model.Diary;
import it.liberheroum.model.Document;
import it.liberheroum.model.GameCharacter;
import it.liberheroum.services.PessimisticLocks;
import it.liberheroum.services.PlanLimits;
import it.liberheroum.services.StorageUsage;
import it.liberheroum.unit.support.QueryStub;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class PlanLimitsTest {

    private static final UUID USER_ID = UUID.fromString("3c9a1f52-7d2e-4b8a-9e61-5f0c2d7a8b14");
    private static final UUID CHARACTER_ID = UUID.fromString("0b8f9c1e-6f0a-4b9e-9c55-3b7a3a1d2f10");

    @Mock
    private Database database;
    @Mock
    private StorageUsage storageUsage;

    private final PlanLimitsConfig config = new PlanLimitsConfig();

    private PlanLimits planLimits;

    @BeforeEach
    void setUp() {
        planLimits = new PlanLimits(database, new PessimisticLocks(database), config, storageUsage);
    }

    private void givenUser(boolean premium) {
        AppUser user = new AppUser();
        user.setId(USER_ID);
        user.setPremium(premium);
        QueryStub<AppUser> users = stubFind(database, AppUser.class);
        when(users.where().findOne()).thenReturn(user);
    }

    private <T> void givenCount(Class<T> type, int count) {
        QueryStub<T> stub = stubFind(database, type);
        when(stub.where().findCount()).thenReturn(count);
    }

    @Test
    void checkCanCreateGameCharacter_freeUserAtLimit_throwsWithTheLimit() {
        givenUser(false);
        givenCount(GameCharacter.class, 3);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanCreateGameCharacter(USER_ID));

        assertThat(thrown).isInstanceOf(ServiceException.class).hasMessage("The account has too many characters (3)");
    }

    @Test
    void checkCanCreateGameCharacter_freeUserBelowLimit_allowsIt() {
        givenUser(false);
        givenCount(GameCharacter.class, 2);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanCreateGameCharacter(USER_ID));

        assertThat(thrown).isNull();
    }

    @Test
    void checkCanCreateGameCharacter_premiumUser_allowsIt() {
        givenUser(true);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanCreateGameCharacter(USER_ID));

        assertThat(thrown).isNull();
    }

    @Test
    void checkCanCreateGameCharacter_configuredLimit_usesIt() {
        config.getFree().setMaxCharacters(5);
        givenUser(false);
        givenCount(GameCharacter.class, 5);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanCreateGameCharacter(USER_ID));

        assertThat(thrown).isInstanceOf(ServiceException.class).hasMessage("The account has too many characters (5)");
    }

    @Test
    void checkCanCreateGameCharacter_userMissing_throwsUserNotFound() {
        stubFind(database, AppUser.class);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanCreateGameCharacter(USER_ID));

        assertThat(thrown).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e).extracting(ResponseStatusException::getStatusCode, ResponseStatusException::getReason)
                        .containsExactly(HttpStatus.NOT_FOUND, "User not found"));
    }

    @Test
    void checkCanCreateDiary_freeUserAtLimit_throwsWithTheLimit() {
        givenUser(false);
        givenCount(Diary.class, 3);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanCreateDiary(USER_ID, CHARACTER_ID));

        assertThat(thrown).isInstanceOf(ServiceException.class).hasMessage("The character has too many diaries (3)");
    }

    @Test
    void checkCanCreateDiary_premiumUser_allowsIt() {
        givenUser(true);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanCreateDiary(USER_ID, CHARACTER_ID));

        assertThat(thrown).isNull();
    }

    @Test
    void checkCanCreateCharacterSheet_freeUserAtLimit_throwsWithTheFreeLimit() {
        givenUser(false);
        givenCount(CharacterSheet.class, 1);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanCreateCharacterSheet(USER_ID, CHARACTER_ID));

        assertThat(thrown).isInstanceOf(ServiceException.class).hasMessage("The character has too many sheets (1)");
    }

    @Test
    void checkCanCreateCharacterSheet_premiumUserAtLimit_throwsWithThePremiumLimit() {
        givenUser(true);
        givenCount(CharacterSheet.class, 10);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanCreateCharacterSheet(USER_ID, CHARACTER_ID));

        assertThat(thrown).isInstanceOf(ServiceException.class).hasMessage("The character has too many sheets (10)");
    }

    @Test
    void checkCanCreateCharacterSheet_premiumUserBelowLimit_allowsIt() {
        givenUser(true);
        givenCount(CharacterSheet.class, 9);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanCreateCharacterSheet(USER_ID, CHARACTER_ID));

        assertThat(thrown).isNull();
    }

    private static final long MB = 1024L * 1024;

    private static Document documentOfSize(long size) {
        Document document = new Document();
        document.setSize(size);
        return document;
    }

    @Test
    void checkCanStore_freeUserWithRoomLeft_allowsIt() {
        givenUser(false);
        when(storageUsage.usedBytes(USER_ID)).thenReturn(90 * MB);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanStore(USER_ID, 10 * MB, null));

        assertThat(thrown).isNull();
    }

    @Test
    void checkCanStore_freeUserOverTheLimit_throwsWithTheLimit() {
        givenUser(false);
        when(storageUsage.usedBytes(USER_ID)).thenReturn(90 * MB);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanStore(USER_ID, 10 * MB + 1, null));

        assertThat(thrown).isInstanceOf(ServiceException.class).hasMessage("Storage limit reached (100 MB)");
    }

    @Test
    void checkCanStore_replacementThatFreesEnough_allowsIt() {
        givenUser(false);
        when(storageUsage.usedBytes(USER_ID)).thenReturn(99 * MB);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanStore(USER_ID, 5 * MB, documentOfSize(4 * MB)));

        assertThat(thrown).isNull();
    }

    @Test
    void checkCanStore_smallerReplacementWhenAlreadyOverTheLimit_allowsItWithoutCounting() {
        givenUser(false);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanStore(USER_ID, 2 * MB, documentOfSize(3 * MB)));

        assertThat(thrown).isNull();
    }

    @Test
    void checkCanStore_premiumUserOverTheFreeLimit_usesThePremiumLimit() {
        givenUser(true);
        when(storageUsage.usedBytes(USER_ID)).thenReturn(5 * 1024 * MB);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanStore(USER_ID, 1, null));

        assertThat(thrown).isInstanceOf(ServiceException.class).hasMessage("Storage limit reached (5120 MB)");
    }

    @Test
    void checkCanStore_userMissing_throwsUserNotFound() {
        stubFind(database, AppUser.class);

        Throwable thrown = catchThrowable(() -> planLimits.checkCanStore(USER_ID, 1, null));

        assertThat(thrown).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }
}
