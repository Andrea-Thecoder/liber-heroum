package it.liberheroum.dto.diary_page;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;
import java.util.UUID;

@Schema(description = "A page found by keyword, with the diary and the character it belongs to")
public record BaseKeywordPageDTO(
        @Schema(description = "Page identifier", examples = {"7e2b4d10-5a3c-4c8e-9f61-2a0b6d3e8c45"})
        UUID id,

        @Schema(description = "Page number inside the diary", examples = {"7"})
        Short pageNumber,

        @Schema(description = "When the text of the page was last changed", examples = {"2026-11-12T20:14:00Z"})
        Instant contentUpdatedAt,

        @Schema(description = "Identifier of the diary of the page", examples = {"5d1e7c0a-2b43-4f6e-8a79-91c2d6f0b8a4"})
        UUID diaryId,

        @Schema(description = "Title of the diary of the page", examples = {"The road north"})
        String diaryTitle,

        @Schema(description = "Name of the character the diary belongs to", examples = {"Aragorn"})
        String characterName) {
}
