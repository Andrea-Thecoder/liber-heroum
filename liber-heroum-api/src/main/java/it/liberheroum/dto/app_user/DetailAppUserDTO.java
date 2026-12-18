package it.liberheroum.dto.app_user;

import io.swagger.v3.oas.annotations.media.Schema;
import it.liberheroum.model.AppUser;

import java.util.Map;

@Schema(description = "The logged-in user")
public record DetailAppUserDTO(
        @Schema(description = "Email of the user", examples = {"mario.rossi@example.com"}, nullable = true)
        String email,

        @Schema(description = "True if the user has a premium account. Read-only: it can only be changed by the backend", examples = {"false"})
        boolean premium,

        @Schema(description = "Free-form settings of the user. An empty object if none are stored: the client then uses its own defaults")
        Map<String, Object> settings,

        @Schema(description = "Temporary URL of the profile image, valid for a few minutes. Null if the user has no profile image", examples = {"http://localhost:8333/diary-documents/5f1c...?X-Amz-Signature=..."}, nullable = true)
        String avatarUrl,

        @Schema(description = "Bytes taken by the files of the account: profile image, character images, diary covers and character sheets", examples = {"13002342"})
        long storageUsedBytes,

        @Schema(description = "Bytes the plan of the user allows for all the files of the account", examples = {"104857600"})
        long storageLimitBytes) {

    public static DetailAppUserDTO from(AppUser user, String avatarUrl, long storageUsedBytes, long storageLimitBytes) {
        return new DetailAppUserDTO(user.getEmail(), user.isPremium(), user.getSettings() == null ? Map.of() : user.getSettings(), avatarUrl,
                storageUsedBytes, storageLimitBytes);
    }
}
