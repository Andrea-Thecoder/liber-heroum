package it.liberheroum.config;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.validator.constraints.time.DurationMin;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Duration;

@Getter
@Setter
@Configuration
@ConfigurationProperties(prefix = "app.supabase")
@Validated
public class SupabaseConfig {

    @NotBlank
    @Pattern(regexp = "https?://.+", message = "must be the address of the Supabase project (SUPABASE_URL)")
    private String url;
    @NotBlank
    @Pattern(regexp = "[^$].*", message = "must be the secret key of the Supabase project (SUPABASE_SECRET_KEY)")
    private String secretKey;
    @NotNull
    @DurationMin(millis = 1)
    private Duration timeout = Duration.ofSeconds(5);
    @Min(0)
    private int deleteRetries = 3;
    @NotNull
    @DurationMin(millis = 1)
    private Duration deleteRetryInitialDelay = Duration.ofMillis(500);

    @Bean
    public RestClient supabaseAuthClient() {
        JdkClientHttpRequestFactory requestFactory =
                new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(timeout).build());
        requestFactory.setReadTimeout(timeout);
        return RestClient.builder()
                .baseUrl(url + "/auth/v1")
                .defaultHeader("apikey", secretKey)
                .requestFactory(requestFactory)
                .build();
    }
}
