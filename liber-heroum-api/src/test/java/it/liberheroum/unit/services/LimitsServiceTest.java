package it.liberheroum.unit.services;

import static org.assertj.core.api.Assertions.assertThat;

import it.liberheroum.config.CharacterBackgroundConfig;
import it.liberheroum.config.DiaryPageConfig;
import it.liberheroum.config.FeedbackConfig;
import it.liberheroum.config.PlanLimitsConfig;
import it.liberheroum.dto.limits.LimitsDTO;
import it.liberheroum.services.LimitsService;
import org.junit.jupiter.api.Test;
import org.springframework.boot.servlet.autoconfigure.MultipartProperties;
import org.springframework.util.unit.DataSize;

class LimitsServiceTest {

    @Test
    void getLimits_configuredValues_returnsThemInBytes() {
        PlanLimitsConfig plans = new PlanLimitsConfig();
        plans.setFree(new PlanLimitsConfig.Limits(5, 6, 2, DataSize.ofMegabytes(200)));
        plans.setPremium(new PlanLimitsConfig.Limits(null, 40, 20, DataSize.ofGigabytes(10)));
        DiaryPageConfig diaryPage = new DiaryPageConfig();
        diaryPage.setMaxKeywordsPerPage(15);
        diaryPage.setMaxKeywordLength(60);
        CharacterBackgroundConfig background = new CharacterBackgroundConfig();
        background.setMaxTextLength(8000);
        FeedbackConfig feedback = new FeedbackConfig();
        feedback.setMaxFiles(4);
        feedback.setMaxTotalFileSize(DataSize.ofMegabytes(7));
        MultipartProperties multipart = new MultipartProperties();
        multipart.setMaxFileSize(DataSize.ofMegabytes(100));

        LimitsDTO limits = new LimitsService(plans, diaryPage, background, feedback, multipart).getLimits();

        assertThat(limits).isEqualTo(new LimitsDTO(
                new LimitsDTO.PlansLimitsDTO(
                        new LimitsDTO.PlanLimitsDTO(5, 6, 2, 209_715_200L),
                        new LimitsDTO.PlanLimitsDTO(null, 40, 20, 10_737_418_240L)),
                new LimitsDTO.DiaryLimitsDTO(100, 10, 30, 15, 60),
                new LimitsDTO.BackgroundLimitsDTO(8000),
                new LimitsDTO.UploadLimitsDTO(104_857_600L),
                new LimitsDTO.FeedbackLimitsDTO(4, 7_340_032L)));
    }
}
