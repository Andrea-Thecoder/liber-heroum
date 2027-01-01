package it.liberheroum.dto.diary_page;

import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

@Schema(description = "A keyword of a diary with the pages that have it, used in the list of the keywords of a diary")
public record BaseDiaryKeywordDTO(
        @Schema(description = "Keyword as written the first time it appears in the diary. Keywords that differ only by case are grouped", examples = {"5 March 1999"})
        String keyword,

        @Schema(description = "Numbers of the pages of the diary that have the keyword, in ascending order")
        List<Short> pageNumbers) {
}
