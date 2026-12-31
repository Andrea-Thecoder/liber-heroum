package it.liberheroum.dto.limits;

import io.swagger.v3.oas.annotations.media.Schema;
import it.liberheroum.config.PlanLimitsConfig;

@Schema(description = "Limits enforced by the API, to be shown by the clients. Sizes are in bytes")
public record LimitsDTO(
        PlansLimitsDTO plans,
        DiaryLimitsDTO diary,
        BackgroundLimitsDTO background,
        UploadLimitsDTO upload,
        FeedbackLimitsDTO feedback) {

    @Schema(description = "Limits of each plan")
    public record PlansLimitsDTO(PlanLimitsDTO free, PlanLimitsDTO premium) {
    }

    @Schema(description = "Limits of a plan")
    public record PlanLimitsDTO(
            @Schema(description = "Characters of the account, players and masters together. Null if unlimited", examples = {"3"}, nullable = true)
            Integer maxCharacters,

            @Schema(description = "Diaries of each character. Null if unlimited", examples = {"3"}, nullable = true)
            Integer maxDiariesPerCharacter,

            @Schema(description = "PDF sheets of each character", examples = {"1"})
            int maxSheetsPerCharacter,

            @Schema(description = "Bytes for all the files of the account", examples = {"104857600"})
            long maxStorageBytes) {

        public static PlanLimitsDTO from(PlanLimitsConfig.Limits limits) {
            return new PlanLimitsDTO(limits.getMaxCharacters(), limits.getMaxDiariesPerCharacter(),
                    limits.getMaxSheetsPerCharacter(), limits.getMaxStorage().toBytes());
        }
    }

    @Schema(description = "Limits of a diary")
    public record DiaryLimitsDTO(
            @Schema(description = "Pages of a diary", examples = {"100"})
            int maxPages,

            @Schema(description = "Different tags of a diary, ignoring case", examples = {"10"})
            int maxTags,

            @Schema(description = "Characters of a tag", examples = {"30"})
            int maxTagLength,

            @Schema(description = "Keywords of a page", examples = {"20"})
            int maxKeywordsPerPage,

            @Schema(description = "Characters of a keyword", examples = {"100"})
            int maxKeywordLength) {
    }

    @Schema(description = "Limits of the background story of a character")
    public record BackgroundLimitsDTO(
            @Schema(description = "Characters of the story", examples = {"50000"})
            int maxTextLength) {
    }

    @Schema(description = "Limits of the uploaded files")
    public record UploadLimitsDTO(
            @Schema(description = "Bytes of a single file", examples = {"10485760"})
            long maxFileBytes) {
    }

    @Schema(description = "Limits of the images of a feedback")
    public record FeedbackLimitsDTO(
            @Schema(description = "Images of a feedback", examples = {"3"})
            int maxFiles,

            @Schema(description = "Bytes of all the images of a feedback together", examples = {"5242880"})
            long maxTotalBytes) {
    }
}
