package it.liberheroum.unit.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.params.provider.Arguments.argumentSet;
import static org.mockito.Mockito.verifyNoInteractions;

import it.liberheroum.controller.KeywordPageController;
import it.liberheroum.exception.ExceptionMapper;
import it.liberheroum.services.KeywordPageService;
import java.net.URI;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

@ExtendWith(MockitoExtension.class)
class KeywordPageControllerTest {

    private static final String KEYWORDS = "/diaries/5d1e7c0a-2b43-4f6e-8a79-91c2d6f0b8a4/keywords";

    @Mock
    private KeywordPageService service;

    private MockMvcTester mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcTester.create(MockMvcBuilders.standaloneSetup(new KeywordPageController(service))
                .setControllerAdvice(new ExceptionMapper())
                .build());
    }

    static Stream<Arguments> invalidParameters() {
        return Stream.of(
                argumentSet("missing keyword", "/pages", "keyword"),
                argumentSet("blank keyword", "/pages?keyword=%20", "keyword"),
                argumentSet("keyword too long", "/pages?keyword=" + "a".repeat(101), "keyword"),
                argumentSet("diary that is not a UUID", "/pages?keyword=bree&diaryId=x", "diaryId"),
                argumentSet("page below 1", "/pages?keyword=bree&page=0", "page"),
                argumentSet("size over the maximum", "/pages?keyword=bree&size=101", "size"),
                argumentSet("text searched in the keywords too long", KEYWORDS + "?keyword=" + "a".repeat(101), "keyword"),
                argumentSet("keywords page below 1", KEYWORDS + "?page=0", "page"),
                argumentSet("keywords size over the maximum", KEYWORDS + "?size=101", "size"));
    }

    @ParameterizedTest
    @MethodSource("invalidParameters")
    void keywordEndpoints_invalidParameter_returnsBadRequestOnThatFieldWithoutCallingService(String uri, String field) {
        MvcTestResult result = mvc.get().uri(URI.create(uri)).exchange();

        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST).bodyJson().extractingPath("$.violations[0].field").isEqualTo(field);
        verifyNoInteractions(service);
    }
}
