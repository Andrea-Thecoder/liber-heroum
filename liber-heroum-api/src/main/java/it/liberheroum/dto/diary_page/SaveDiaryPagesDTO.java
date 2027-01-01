package it.liberheroum.dto.diary_page;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Schema(description = "Pages of a diary to save together, for example because some text moved from one to the next: all of them are saved or none")
public record SaveDiaryPagesDTO(
        @Schema(description = "Number of pages of the diary the client last read. The pages to add go right after them", examples = {"2"}, requiredMode = Schema.RequiredMode.REQUIRED)
        @NotNull @Min(0) Integer pageCount,

        @Schema(description = "Pages that already exist and have a new content", requiredMode = Schema.RequiredMode.REQUIRED)
        @NotNull @Size(max = 100) List<@NotNull @Valid UpdatedPage> updated,

        @Schema(description = "Pages to add at the end of the diary, in order", requiredMode = Schema.RequiredMode.REQUIRED)
        @NotNull @Size(max = 100) List<@NotNull @Valid InsertDiaryPageDTO> added) {

    @Schema(hidden = true)
    @AssertTrue(message = "at least one page is required and the same page cannot appear twice")
    public boolean isPagesValid() {
        return updated == null || added == null
                || (!updated.isEmpty() || !added.isEmpty())
                && updated.stream().filter(page -> page != null && page.id() != null).map(UpdatedPage::id).distinct().count()
                == updated.stream().filter(page -> page != null && page.id() != null).count();
    }

    @Schema(description = "New content of an existing page")
    public record UpdatedPage(
            @Schema(description = "Page identifier", examples = {"7e2b4d10-5a3c-4c8e-9f61-2a0b6d3e8c45"}, requiredMode = Schema.RequiredMode.REQUIRED)
            @NotNull UUID id,

            @Schema(description = "New content of the page as a rich text document (JSON), with the same rules as the update of a single page", examples = {"{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"Day one on the road to Erebor.\"}]}]}"}, requiredMode = Schema.RequiredMode.REQUIRED)
            @NotEmpty Map<String, Object> content,

            @Schema(description = "Version of the page the client last read", examples = {"3"}, requiredMode = Schema.RequiredMode.REQUIRED)
            @NotNull Long version,

            @Schema(description = "True if the user did not write in this page and only received or gave text because the pages shifted: the date of the last change of its text stays the same", examples = {"false"}, defaultValue = "false")
            Boolean moved) {
    }
}
