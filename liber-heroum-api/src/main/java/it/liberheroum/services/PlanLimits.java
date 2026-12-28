package it.liberheroum.services;

import io.ebean.Database;
import it.liberheroum.config.PlanLimitsConfig;
import it.liberheroum.exception.ServiceException;
import it.liberheroum.model.AppUser;
import it.liberheroum.model.CharacterSheet;
import it.liberheroum.model.Diary;
import it.liberheroum.model.Document;
import it.liberheroum.model.GameCharacter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.util.unit.DataSize;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Component
@RequiredArgsConstructor
public class PlanLimits {

    private final Database database;
    private final PessimisticLocks pessimisticLocks;
    private final PlanLimitsConfig config;
    private final StorageUsage storageUsage;

    public void checkCanCreateGameCharacter(UUID appUserId) {
        Integer max = limitsOf(appUserId).getMaxCharacters();
        if (max == null) {
            return;
        }
        int count = database.find(GameCharacter.class)
                .setLabel("checkCanCreateGameCharacter")
                .where().eq("owner.id", appUserId)
                .findCount();
        if (count >= max) {
            throw new ServiceException("The account has too many characters (" + max + ")");
        }
    }

    public void checkCanCreateDiary(UUID appUserId, UUID characterId) {
        Integer max = limitsOf(appUserId).getMaxDiariesPerCharacter();
        if (max == null) {
            return;
        }
        int count = database.find(Diary.class)
                .setLabel("checkCanCreateDiary")
                .where().eq("character.id", characterId)
                .findCount();
        if (count >= max) {
            throw new ServiceException("The character has too many diaries (" + max + ")");
        }
    }

    public void checkCanCreateCharacterSheet(UUID appUserId, UUID characterId) {
        int max = limitsOf(appUserId).getMaxSheetsPerCharacter();
        int count = database.find(CharacterSheet.class)
                .setLabel("checkCanCreateCharacterSheet")
                .where().eq("character.id", characterId)
                .findCount();
        if (count >= max) {
            throw new ServiceException("The character has too many sheets (" + max + ")");
        }
    }

    public void checkCanStore(UUID appUserId, long newBytes, Document replaced) {
        DataSize max = limitsOf(appUserId).getMaxStorage();
        long freed = replaced == null ? 0 : replaced.getSize();
        if (newBytes <= freed) {
            return;
        }
        long used = storageUsage.usedBytes(appUserId);
        if (used - freed + newBytes > max.toBytes()) {
            throw new ServiceException("Storage limit reached (" + max.toMegabytes() + " MB)");
        }
    }

    private PlanLimitsConfig.Limits limitsOf(UUID appUserId) {
        AppUser user = pessimisticLocks.lockAppUser(appUserId);
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        }
        return config.limitsFor(user.isPremium());
    }
}
