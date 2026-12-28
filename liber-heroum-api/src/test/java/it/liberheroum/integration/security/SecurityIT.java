package it.liberheroum.integration.security;

import static it.liberheroum.integration.support.TestContainers.SUPABASE;
import static org.assertj.core.api.Assertions.assertThat;

import com.nimbusds.jwt.JWTClaimsSet;
import it.liberheroum.integration.support.AbstractIntegrationTest;
import it.liberheroum.integration.support.TestJwt;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.boot.test.web.server.LocalManagementPort;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

class SecurityIT extends AbstractIntegrationTest {

    @LocalServerPort
    private int port;

    @LocalManagementPort
    private int managementPort;

    private static String claims(String token) {
        return new String(Base64.getUrlDecoder().decode(token.split("\\.")[1]), StandardCharsets.UTF_8);
    }

    private static String bearer(String token) {
        return "Bearer " + token;
    }

    @Test
    void readyz_noToken_returnsOnlyTheStatus() {
        MvcTestResult result = mvc.get().uri("/readyz").exchange();

        assertThat(result).hasStatusOk().bodyJson().isStrictlyEqualTo("{\"status\":\"UP\"}");
    }

    @Test
    void findAllGameCharacters_noToken_returnsUnauthorized() {
        assertThat(mvc.get().uri("/characters")).hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void findAllGameCharacters_userToken_returnsOk() {
        String token = SUPABASE.userToken();

        assertThat(mvc.get().uri("/characters").header(HttpHeaders.AUTHORIZATION, bearer(token))).hasStatusOk();
    }

    @Test
    void findAllGameCharacters_adminToken_returnsOk() {
        String token = SUPABASE.adminToken();

        assertThat(mvc.get().uri("/characters").header(HttpHeaders.AUTHORIZATION, bearer(token))).hasStatusOk();
    }

    @Test
    void findAllGameCharacters_tokenWithoutRoles_returnsForbidden() {
        String token = SUPABASE.anonymousToken();

        assertThat(mvc.get().uri("/characters").header(HttpHeaders.AUTHORIZATION, bearer(token))).hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    void findAllGameCharacters_tokenForAnotherAudience_returnsUnauthorized() {
        String token = SUPABASE.userTokenWith(claims -> claims.audience("another-api"));

        assertThat(mvc.get().uri("/characters").header(HttpHeaders.AUTHORIZATION, bearer(token))).hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void findAllGameCharacters_forgedSignature_returnsUnauthorized() {
        String forged = SUPABASE.userTokenSignedWithAnotherKey();

        assertThat(mvc.get().uri("/characters").header(HttpHeaders.AUTHORIZATION, bearer(forged))).hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void findAllGameCharacters_tamperedClaims_returnsUnauthorized() {
        String[] parts = SUPABASE.anonymousToken().split("\\.");
        String elevated = claims(String.join(".", parts)).replace("\"is_anonymous\":true", "\"is_anonymous\":false");
        String tampered = parts[0] + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(elevated.getBytes(StandardCharsets.UTF_8)) + "." + parts[2];

        assertThat(mvc.get().uri("/characters").header(HttpHeaders.AUTHORIZATION, bearer(tampered))).hasStatus(HttpStatus.UNAUTHORIZED);
    }

    static Stream<Consumer<JWTClaimsSet.Builder>> invalidClaims() {
        return Stream.of(
                claims -> claims.expirationTime(Date.from(Instant.now().minus(Duration.ofMinutes(5)))),
                claims -> claims.issuer("https://another-project.supabase.co/auth/v1"));
    }

    @ParameterizedTest
    @MethodSource("invalidClaims")
    void findAllGameCharacters_expiredOrForeignToken_returnsUnauthorized(Consumer<JWTClaimsSet.Builder> change) {
        String token = SUPABASE.userTokenWith(change);

        assertThat(mvc.get().uri("/characters").header(HttpHeaders.AUTHORIZATION, bearer(token))).hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void createAppUser_tokenWithoutRoles_returnsOk() {
        String token = SUPABASE.anonymousToken();

        assertThat(mvc.post().uri("/me").header(HttpHeaders.AUTHORIZATION, bearer(token))).hasStatusOk();
    }

    @Test
    void createAppUser_supabaseToken_storesTheUserId() {
        String subject = SUPABASE.createUser();

        mvc.post().uri("/me").header(HttpHeaders.AUTHORIZATION, bearer(SUPABASE.userToken(subject))).exchange();

        assertThat(jdbc.queryForObject("select subject from app_user", String.class)).isEqualTo(subject);
    }

    @Test
    void deleteAppUser_recentLogin_deletesTheUserOnSupabaseAndTheBackendData() {
        String subject = SUPABASE.createUser();
        String token = SUPABASE.userToken(subject);
        mvc.post().uri("/me").header(HttpHeaders.AUTHORIZATION, bearer(token)).exchange();

        MvcTestResult result = mvc.delete().uri("/me").header(HttpHeaders.AUTHORIZATION, bearer(token)).exchange();

        assertThat(result).hasStatusOk();
        assertThat(SUPABASE.hasUser(subject)).isFalse();
        assertThat(countRows("app_user")).isZero();
    }

    @Test
    void deleteAppUser_userAlreadyDeletedOnSupabase_returnsOk() {
        String token = SUPABASE.userToken(SUPABASE.createUser());
        mvc.post().uri("/me").header(HttpHeaders.AUTHORIZATION, bearer(token)).exchange();
        mvc.delete().uri("/me").header(HttpHeaders.AUTHORIZATION, bearer(token)).exchange();

        assertThat(mvc.delete().uri("/me").header(HttpHeaders.AUTHORIZATION, bearer(token))).hasStatusOk();
    }

    @Test
    void createAppUser_noToken_returnsUnauthorized() {
        assertThat(mvc.post().uri("/me")).hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void deleteAppUser_noToken_returnsUnauthorized() {
        assertThat(mvc.delete().uri("/me")).hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void getApiDocs_noToken_returnsOk() {
        assertThat(mvc.get().uri("/v3/api-docs")).hasStatusOk();
    }

    @Test
    void getDiaryById_tokenWithoutRoles_returnsForbidden() {
        String token = SUPABASE.anonymousToken();

        assertThat(mvc.get().uri("/diaries/{id}", UUID.randomUUID()).header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    void findAllDiaryPagesByDiary_tokenWithoutRoles_returnsForbidden() {
        String token = SUPABASE.anonymousToken();

        assertThat(mvc.get().uri("/diaries/{id}/pages", UUID.randomUUID()).header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    void deleteDiaryPage_tokenWithoutRoles_returnsForbidden() {
        String token = SUPABASE.anonymousToken();

        assertThat(mvc.delete().uri("/pages/{id}", UUID.randomUUID()).header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    void preflight_allowedOrigin_returnsAllowOriginHeader() {
        assertThat(mvc.options().uri("/characters")
                .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .headers().hasValue(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173");
    }

    @Test
    void createFeedback_noToken_returnsCreated() {
        assertThat(mvc.post().uri("/feedback").multipart()
                .param("type", "idea").param("message", "Great tags").param("email", "alira@example.com").param("consent", "true"))
                .hasStatus(HttpStatus.CREATED);
    }

    @Test
    void findAllFeedbacks_userToken_returnsForbidden() {
        String token = SUPABASE.userToken();

        assertThat(mvc.get().uri("/feedback").header(HttpHeaders.AUTHORIZATION, bearer(token))).hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    void findAllFeedbacks_adminToken_returnsOk() {
        String token = SUPABASE.adminToken();

        assertThat(mvc.get().uri("/feedback").header(HttpHeaders.AUTHORIZATION, bearer(token))).hasStatusOk();
    }

    @Test
    void findAllFeedbacks_tokenWithoutRoles_returnsForbidden() {
        String token = SUPABASE.anonymousToken();

        assertThat(mvc.get().uri("/feedback").header(HttpHeaders.AUTHORIZATION, bearer(token))).hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    void getActuatorHealth_noToken_returnsStatusWithoutDetails() {
        HttpResponse<String> response = managementGet("/actuator/health");

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).contains("\"status\":\"UP\"").doesNotContain("components");
    }

    @Test
    void getActuatorHealth_userToken_returnsStatusWithoutDetails() {
        String token = SUPABASE.userToken();

        HttpResponse<String> response = managementGet("/actuator/health", HttpHeaders.AUTHORIZATION, bearer(token));

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).doesNotContain("components");
    }

    @Test
    void getActuatorHealth_tokenWithoutRoles_returnsOk() {
        String token = SUPABASE.anonymousToken();

        HttpResponse<String> response = managementGet("/actuator/health", HttpHeaders.AUTHORIZATION, bearer(token));

        assertThat(response.statusCode()).isEqualTo(200);
    }

    @Test
    void getActuatorHealth_adminToken_showsDetails() {
        String token = SUPABASE.adminToken();

        HttpResponse<String> response = managementGet("/actuator/health", HttpHeaders.AUTHORIZATION, bearer(token));

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).contains("\"components\"", "\"db\"");
    }

    @Test
    void getActuatorPrometheus_noToken_returnsMetricsTaggedWithApplication() {
        HttpResponse<String> response = managementGet("/actuator/prometheus");

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).contains("jvm_memory_used_bytes{application=\"liber-heroum-api\"");
    }

    @Test
    void getActuatorPrometheus_afterApiRequest_exposesResponseTimeHistogram() {
        realGet("/characters");

        HttpResponse<String> response = managementGet("/actuator/prometheus");

        assertThat(response.body()).contains("http_server_requests_seconds_bucket{");
    }

    @Test
    void getActuatorInfo_noToken_returnsUnauthorized() {
        HttpResponse<String> response = managementGet("/actuator/info");

        assertThat(response.statusCode()).isEqualTo(401);
    }

    @Test
    void getActuatorInfo_tokenWithoutRoles_returnsForbidden() {
        String token = SUPABASE.anonymousToken();

        HttpResponse<String> response = managementGet("/actuator/info", HttpHeaders.AUTHORIZATION, bearer(token));

        assertThat(response.statusCode()).isEqualTo(403);
    }

    @Test
    void getActuatorInfo_userToken_returnsForbidden() {
        String token = SUPABASE.userToken();

        HttpResponse<String> response = managementGet("/actuator/info", HttpHeaders.AUTHORIZATION, bearer(token));

        assertThat(response.statusCode()).isEqualTo(403);
    }

    @Test
    void getActuatorInfo_adminToken_returnsOk() {
        String token = SUPABASE.adminToken();

        HttpResponse<String> response = managementGet("/actuator/info", HttpHeaders.AUTHORIZATION, bearer(token));

        assertThat(response.statusCode()).isEqualTo(200);
    }

    @Test
    void getActuatorMetrics_adminToken_returnsNotFound() {
        String token = SUPABASE.adminToken();

        HttpResponse<String> response = managementGet("/actuator/metrics", HttpHeaders.AUTHORIZATION, bearer(token));

        assertThat(response.statusCode()).isEqualTo(404);
    }

    @Test
    void getActuatorPrometheus_applicationPortAdminToken_returnsNotFound() {
        String token = SUPABASE.adminToken();

        HttpResponse<String> response = realGet("/actuator/prometheus", HttpHeaders.AUTHORIZATION, bearer(token));

        assertThat(response.statusCode()).isEqualTo(404);
    }

    @Test
    void getActuatorHealth_applicationPortNoToken_returnsUnauthorized() {
        HttpResponse<String> response = realGet("/actuator/health");

        assertThat(response.statusCode()).isEqualTo(401);
    }

    @Test
    void getSwaggerUiIndex_noToken_returnsOk() {
        assertThat(mvc.get().uri("/swagger-ui/index.html")).hasStatusOk();
    }

    @Test
    void getGameCharacterById_adminTokenOnOtherUsersCharacter_returnsNotFound() {
        createAppUser(TestJwt.otherUser());
        UUID othersCharacter = createGameCharacter("Samwise", TestJwt.otherUser());
        String token = SUPABASE.adminToken();

        assertThat(mvc.get().uri("/characters/{id}", othersCharacter).header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .hasStatus(HttpStatus.NOT_FOUND);
    }

    private static final String ALLOWED_ORIGIN = "http://localhost:5173";

    private String exposedHeadersOfStepUpResponse() {
        return mvc.delete().uri("/me")
                .header(HttpHeaders.ORIGIN, ALLOWED_ORIGIN)
                .with(TestJwt.authenticatedAt(Instant.now().minus(Duration.ofMinutes(10))))
                .exchange().getResponse().getHeader(HttpHeaders.ACCESS_CONTROL_EXPOSE_HEADERS);
    }

    @Test
    void preflight_deleteMe_allowsDeleteMethod() {
        String allowedMethods = mvc.options().uri("/me")
                .header(HttpHeaders.ORIGIN, ALLOWED_ORIGIN)
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "DELETE")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization")
                .exchange().getResponse().getHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_METHODS);

        assertThat(allowedMethods).contains("DELETE");
    }

    @Test
    void deleteAppUser_crossOriginOldLogin_returnsAllowOriginHeader() {
        assertThat(mvc.delete().uri("/me")
                .header(HttpHeaders.ORIGIN, ALLOWED_ORIGIN)
                .with(TestJwt.authenticatedAt(Instant.now().minus(Duration.ofMinutes(10)))))
                .headers().hasValue(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ALLOWED_ORIGIN);
    }

    @Test
    void deleteAppUser_crossOriginOldLogin_exposesWwwAuthenticateHeader() {
        assertThat(exposedHeadersOfStepUpResponse()).contains(HttpHeaders.WWW_AUTHENTICATE);
    }

    static Stream<Arguments> meEndpoints() {
        return Stream.of(
                Arguments.of(HttpMethod.GET, "/me"),
                Arguments.of(HttpMethod.POST, "/me"),
                Arguments.of(HttpMethod.PATCH, "/me/settings"),
                Arguments.of(HttpMethod.PUT, "/me/avatar"),
                Arguments.of(HttpMethod.DELETE, "/me/avatar"));
    }

    private HttpResponse<String> realGet(String path, String... headers) {
        return get("http://localhost:" + port + "/api/v1/liber-heroum-api" + path, headers);
    }

    private HttpResponse<String> managementGet(String path, String... headers) {
        return get("http://localhost:" + managementPort + path, headers);
    }

    private static HttpResponse<String> get(String url, String... headers) {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(url)).GET();
        Stream.iterate(0, index -> index < headers.length, index -> index + 2)
                .forEach(index -> request.header(headers[index], headers[index + 1]));
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    @ParameterizedTest
    @MethodSource("meEndpoints")
    void meEndpoint_tokenWithoutRoles_isNotForbidden(HttpMethod method, String path) {
        String token = SUPABASE.anonymousToken();

        MvcTestResult result = mvc.method(method).uri(path).header(HttpHeaders.AUTHORIZATION, bearer(token)).exchange();

        assertThat(result.getResponse().getStatus()).isNotIn(401, 403);
    }

    @Test
    void getSwaggerConfig_noToken_returnsOk() {
        assertThat(mvc.get().uri("/v3/api-docs/swagger-config")).hasStatusOk();
    }

    @Test
    void findAllGameCharacters_userTokenOverRealHttp_setsNoSessionCookie() {
        String token = SUPABASE.userToken();

        HttpResponse<String> response = realGet("/characters", HttpHeaders.AUTHORIZATION, bearer(token));

        assertThat(response.headers().allValues(HttpHeaders.SET_COOKIE)).isEmpty();
    }

    @Test
    void findAllGameCharacters_noTokenOverRealHttp_setsNoSessionCookie() {
        HttpResponse<String> response = realGet("/characters");

        assertThat(response.headers().allValues(HttpHeaders.SET_COOKIE)).isEmpty();
    }

    @Test
    void findAllGameCharacters_tokenWithoutRolesOverRealHttp_setsNoSessionCookie() {
        String token = SUPABASE.anonymousToken();

        HttpResponse<String> response = realGet("/characters", HttpHeaders.AUTHORIZATION, bearer(token));

        assertThat(response.headers().allValues(HttpHeaders.SET_COOKIE)).isEmpty();
    }
}
