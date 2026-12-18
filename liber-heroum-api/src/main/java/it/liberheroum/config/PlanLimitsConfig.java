package it.liberheroum.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.unit.DataSize;
import org.springframework.validation.annotation.Validated;

@Getter
@Setter
@Configuration
@ConfigurationProperties(prefix = "app.plan")
@Validated
public class PlanLimitsConfig {

    @Valid
    @NotNull
    private Limits free = new Limits(3, 3, 1, DataSize.ofMegabytes(100));

    @Valid
    @NotNull
    private Limits premium = new Limits(null, null, 10, DataSize.ofGigabytes(5));

    public Limits limitsFor(boolean premiumUser) {
        return premiumUser ? premium : free;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Limits {

        @Positive
        private Integer maxCharacters;

        @Positive
        private Integer maxDiariesPerCharacter;

        @NotNull
        @Positive
        private Integer maxSheetsPerCharacter;

        @NotNull
        private DataSize maxStorage;

        @AssertTrue(message = "app.plan.*.max-storage must be greater than zero")
        public boolean isMaxStoragePositive() {
            return maxStorage == null || maxStorage.toBytes() > 0;
        }
    }
}
