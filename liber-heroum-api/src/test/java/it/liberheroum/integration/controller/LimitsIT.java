package it.liberheroum.integration.controller;

import static org.assertj.core.api.Assertions.assertThat;

import it.liberheroum.integration.support.AbstractIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

class LimitsIT extends AbstractIntegrationTest {

    @Test
    void getLimits_noToken_returnsTheLimitsAndCanBeCached() {
        MvcTestResult result = mvc.get().uri("/limits").exchange();

        assertThat(result).hasStatusOk().hasHeader(HttpHeaders.CACHE_CONTROL, "max-age=300, public")
                .bodyJson().isStrictlyEqualTo("""
                        {
                          "plans": {
                            "free": {"maxCharacters": 3, "maxDiariesPerCharacter": 3, "maxSheetsPerCharacter": 1, "maxStorageBytes": 104857600},
                            "premium": {"maxCharacters": null, "maxDiariesPerCharacter": null, "maxSheetsPerCharacter": 10, "maxStorageBytes": 5368709120}
                          },
                          "diary": {"maxPages": 100, "maxTags": 10, "maxTagLength": 30, "maxKeywordsPerPage": 20, "maxKeywordLength": 100},
                          "background": {"maxTextLength": 50000},
                          "upload": {"maxFileBytes": 10485760},
                          "feedback": {"maxFiles": 3, "maxTotalBytes": 5242880}
                        }""");
    }
}
