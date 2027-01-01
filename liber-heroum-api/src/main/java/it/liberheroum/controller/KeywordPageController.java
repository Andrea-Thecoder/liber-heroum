package it.liberheroum.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import it.liberheroum.dto.PagedResultDTO;
import it.liberheroum.dto.diary_page.BaseDiaryKeywordDTO;
import it.liberheroum.dto.diary_page.BaseKeywordPageDTO;
import it.liberheroum.dto.search.DiaryKeywordSearchRequest;
import it.liberheroum.dto.search.KeywordPageSearchRequest;
import it.liberheroum.exception.ExceptionResponse;
import it.liberheroum.services.KeywordPageService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import java.util.UUID;

@Tag(name = "Diary page keywords", description = "Find the pages of the diaries of the logged-in user by their keywords")
@SecurityRequirement(name = "bearerAuth")
@RestController
@RequiredArgsConstructor
public class KeywordPageController {

    private final KeywordPageService service;

    @Operation(
            summary = "Find pages by keyword",
            description = "Returns the pages of the diaries of the logged-in user that have a keyword containing the given text, ignoring case. "
                    + "A keyword is a text the user marked in the page (mark keyword of the content); the rest of the text is not searched. "
                    + "A page appears once even if several of its keywords match. With diaryId only that diary is searched. "
                    + "The pages are sorted from the one whose text was changed most recently.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Page of the pages found (empty list if none)"),
            @ApiResponse(responseCode = "400", description = "Invalid search parameters (for example missing or blank keyword, keyword longer than 100 characters, page below 1, size above 100, or diary identifier that is not a UUID)",
                    content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                            schema = @Schema(implementation = ExceptionResponse.class))),
            @ApiResponse(responseCode = "401", description = "Missing, expired or invalid token", content = @Content),
            @ApiResponse(responseCode = "403", description = "The user has neither the user nor the admin role", content = @Content),
            @ApiResponse(responseCode = "404", description = "Diary not found, or its character is owned by another user",
                    content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                            schema = @Schema(implementation = ExceptionResponse.class)))
    })
    @GetMapping(path = "/pages", produces = MediaType.APPLICATION_JSON_VALUE)
    public PagedResultDTO<BaseKeywordPageDTO> findAllDiaryPagesByKeyword(@Valid @ParameterObject KeywordPageSearchRequest request) {
        return service.findAllDiaryPagesByKeyword(request);
    }

    @Operation(
            summary = "List the keywords of a diary",
            description = "Returns the keywords marked in the pages of a diary of the logged-in user, each with the numbers of the pages that have it. "
                    + "Keywords that differ only by case are one, with the spelling of the first time. "
                    + "They are in alphabetical order and can be filtered by a text they contain.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Page of the keywords of the diary (empty list if none)"),
            @ApiResponse(responseCode = "400", description = "Keyword too long or with characters that cannot be stored, invalid pagination (page below 1, size outside 1-100) or diary identifier that is not a UUID",
                    content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                            schema = @Schema(implementation = ExceptionResponse.class))),
            @ApiResponse(responseCode = "401", description = "Missing, expired or invalid token", content = @Content),
            @ApiResponse(responseCode = "403", description = "The user has neither the user nor the admin role", content = @Content),
            @ApiResponse(responseCode = "404", description = "Diary not found, or its character is owned by another user",
                    content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                            schema = @Schema(implementation = ExceptionResponse.class)))
    })
    @GetMapping(path = "/diaries/{diaryId}/keywords", produces = MediaType.APPLICATION_JSON_VALUE)
    public PagedResultDTO<BaseDiaryKeywordDTO> findAllDiaryKeywordsByDiary(
            @Parameter(description = "Diary identifier", example = "5d1e7c0a-2b43-4f6e-8a79-91c2d6f0b8a4") @PathVariable UUID diaryId,
            @Valid @ParameterObject DiaryKeywordSearchRequest request) {
        return service.findAllDiaryKeywordsByDiary(diaryId, request);
    }
}
