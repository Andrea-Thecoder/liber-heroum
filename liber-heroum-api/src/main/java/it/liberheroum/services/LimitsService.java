package it.liberheroum.services;

import it.liberheroum.config.CharacterBackgroundConfig;
import it.liberheroum.config.DiaryPageConfig;
import it.liberheroum.config.FeedbackConfig;
import it.liberheroum.config.PlanLimitsConfig;
import it.liberheroum.dto.diary_page_tag.UpdateDiaryPageTagDTO;
import it.liberheroum.dto.limits.LimitsDTO;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.servlet.autoconfigure.MultipartProperties;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class LimitsService {

    private final PlanLimitsConfig plans;
    private final DiaryPageConfig diaryPage;
    private final CharacterBackgroundConfig background;
    private final FeedbackConfig feedback;
    private final MultipartProperties multipart;

    public LimitsDTO getLimits() {
        return new LimitsDTO(
                new LimitsDTO.PlansLimitsDTO(
                        LimitsDTO.PlanLimitsDTO.from(plans.getFree()),
                        LimitsDTO.PlanLimitsDTO.from(plans.getPremium())),
                new LimitsDTO.DiaryLimitsDTO(DiaryPageService.MAX_PAGES, DiaryPageTagService.MAX_TAGS_PER_DIARY,
                        UpdateDiaryPageTagDTO.MAX_TAG_LENGTH, diaryPage.getMaxKeywordsPerPage(),
                        diaryPage.getMaxKeywordLength()),
                new LimitsDTO.BackgroundLimitsDTO(background.getMaxTextLength()),
                new LimitsDTO.UploadLimitsDTO(multipart.getMaxFileSize().toBytes()),
                new LimitsDTO.FeedbackLimitsDTO(feedback.getMaxFiles(), feedback.getMaxTotalFileSize().toBytes()));
    }
}
