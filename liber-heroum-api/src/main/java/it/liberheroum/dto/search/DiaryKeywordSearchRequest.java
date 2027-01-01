package it.liberheroum.dto.search;

import io.swagger.v3.oas.annotations.media.Schema;
import it.liberheroum.validation.ValidText;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "Search filter and pagination for the keywords of a diary, always in alphabetical order")
public class DiaryKeywordSearchRequest {

    @Size(max = 100)
    @ValidText
    @Schema(description = "Case-insensitive text contained in the keyword. Without it all the keywords of the diary are returned", examples = {"march"})
    private String keyword;

    @Min(1)
    @Schema(description = "Page number (1-based)", examples = {"1"})
    private int page = 1;

    @Min(1)
    @Max(100)
    @Schema(description = "Number of results per page", examples = {"20"})
    private int size = 20;
}
