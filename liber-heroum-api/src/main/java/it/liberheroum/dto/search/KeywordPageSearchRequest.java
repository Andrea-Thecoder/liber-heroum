package it.liberheroum.dto.search;

import io.swagger.v3.oas.annotations.media.Schema;
import it.liberheroum.validation.ValidText;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Getter
@Setter
@Schema(description = "Search filter and pagination for the pages that have a keyword, always sorted from the text changed most recently")
public class KeywordPageSearchRequest {

    @NotBlank
    @Size(max = 100)
    @ValidText
    @Schema(description = "Case-insensitive text contained in a keyword of the page", examples = {"march 1999"}, requiredMode = Schema.RequiredMode.REQUIRED)
    private String keyword;

    @Schema(description = "Diary to search in. Without it the search covers all the diaries of the logged-in user", examples = {"5d1e7c0a-2b43-4f6e-8a79-91c2d6f0b8a4"})
    private UUID diaryId;

    @Min(1)
    @Schema(description = "Page number (1-based)", examples = {"1"})
    private int page = 1;

    @Min(1)
    @Max(100)
    @Schema(description = "Number of results per page", examples = {"20"})
    private int size = 20;
}
