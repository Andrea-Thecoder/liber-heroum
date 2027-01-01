package it.liberheroum.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import it.liberheroum.dto.limits.LimitsDTO;
import it.liberheroum.services.LimitsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;

@Tag(name = "Limits", description = "Limits enforced by the API (public, read only)")
@RestController
@RequestMapping("/limits")
@RequiredArgsConstructor
public class LimitsController {

    private static final CacheControl CACHE = CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic();

    private final LimitsService service;

    @Operation(
            summary = "Get the limits",
            description = "Public endpoint, no token needed. Returns the limits the API enforces on plans, diaries, background stories, "
                    + "uploaded files and feedback images. The response can be cached for 5 minutes.")
    @ApiResponse(responseCode = "200", description = "The limits")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<LimitsDTO> getLimits() {
        return ResponseEntity.ok().cacheControl(CACHE).body(service.getLimits());
    }
}
