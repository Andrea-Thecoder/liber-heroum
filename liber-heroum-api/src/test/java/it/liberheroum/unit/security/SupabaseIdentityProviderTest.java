package it.liberheroum.unit.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import com.sun.net.httpserver.HttpServer;
import it.liberheroum.config.SupabaseConfig;
import it.liberheroum.security.AppRole;
import it.liberheroum.security.SupabaseIdentityProvider;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Queue;
import java.util.Set;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

class SupabaseIdentityProviderTest {

    private static final String SUBJECT = "6f1c2a8e-3b4d-4e5f-9a0b-1c2d3e4f5a6b";
    private static final long LOGIN = 1793117403L;
    private static final Reply FOUND = new Reply(200, "{}");
    private static final Reply DELETED = new Reply(200, "{}");
    private static final Reply FAILED = new Reply(500, "{}");
    private static final Reply USER_NOT_FOUND = new Reply(404, "{\"code\":404,\"error_code\":\"user_not_found\"}");
    private static final Reply WRONG_ADDRESS = new Reply(404, "404 page not found");

    private final Queue<Reply> replies = new ConcurrentLinkedQueue<>();
    private final Queue<String> requests = new ConcurrentLinkedQueue<>();
    private final SupabaseConfig config = new SupabaseConfig();

    private HttpServer server;
    private SupabaseIdentityProvider provider;

    private record Reply(int status, String body) {
    }

    @BeforeEach
    void setUp() throws IOException {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/", exchange -> {
            requests.add(exchange.getRequestMethod() + " " + exchange.getRequestURI() + " "
                    + exchange.getRequestHeaders().getFirst("apikey"));
            Reply reply = replies.remove();
            byte[] body = reply.body().getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(reply.status(), body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
        config.setUrl("http://" + server.getAddress().getAddress().getHostAddress() + ":" + server.getAddress().getPort());
        config.setSecretKey("test-key");
        config.setDeleteRetries(2);
        config.setDeleteRetryInitialDelay(Duration.ofMillis(1));
        provider = new SupabaseIdentityProvider(config.supabaseAuthClient(), config);
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    private static Jwt.Builder token() {
        return Jwt.withTokenValue("token").header("alg", "none").subject(SUBJECT);
    }

    private static Jwt tokenWithRoles(Object roles) {
        return token().claim("role", "authenticated").claim("app_metadata", Map.of("roles", roles)).build();
    }

    private static Jwt tokenWithMethods(Object methods) {
        return token().claim("amr", methods).build();
    }

    @Test
    void userExists_accountExists_returnsTrue() {
        replies.add(FOUND);

        boolean exists = provider.userExists(SUBJECT);

        assertThat(exists).isTrue();
        assertThat(requests).containsExactly("GET /auth/v1/admin/users/" + SUBJECT + " test-key");
    }

    @Test
    void userExists_accountDeleted_returnsFalse() {
        replies.add(USER_NOT_FOUND);

        boolean exists = provider.userExists(SUBJECT);

        assertThat(exists).isFalse();
    }

    private static Stream<Reply> answersThatSayNothingAboutTheUser() {
        return Stream.of(FAILED, WRONG_ADDRESS);
    }

    @ParameterizedTest
    @MethodSource("answersThatSayNothingAboutTheUser")
    void userExists_unclearAnswer_throwsBadGateway(Reply reply) {
        replies.add(reply);

        Throwable thrown = catchThrowable(() -> provider.userExists(SUBJECT));

        assertThat(thrown).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_GATEWAY));
    }

    @Test
    void deleteUser_accountExists_callsAdminApiWithSecretKey() {
        replies.add(DELETED);

        provider.deleteUser(SUBJECT);

        assertThat(requests).containsExactly("DELETE /auth/v1/admin/users/" + SUBJECT + " test-key");
    }

    @Test
    void deleteUser_accountAlreadyDeleted_isConsideredDone() {
        replies.add(USER_NOT_FOUND);

        Throwable thrown = catchThrowable(() -> provider.deleteUser(SUBJECT));

        assertThat(thrown).isNull();
    }

    @Test
    void deleteUser_temporaryFailure_isRetried() {
        replies.addAll(List.of(FAILED, DELETED));

        provider.deleteUser(SUBJECT);

        assertThat(requests).hasSize(2);
    }

    @Test
    void deleteUser_alwaysFails_throwsBadGatewayAfterConfiguredRetries() {
        replies.addAll(List.of(FAILED, FAILED, FAILED));

        Throwable thrown = catchThrowable(() -> provider.deleteUser(SUBJECT));

        assertThat(requests).hasSize(3);
        assertThat(thrown).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_GATEWAY));
    }

    @Test
    void deleteUser_notFoundFromWrongAddress_throwsBadGateway() {
        replies.addAll(List.of(WRONG_ADDRESS, WRONG_ADDRESS, WRONG_ADDRESS));

        Throwable thrown = catchThrowable(() -> provider.deleteUser(SUBJECT));

        assertThat(thrown).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_GATEWAY));
    }

    @Test
    void readRoles_authenticatedUser_returnsUser() {
        Set<AppRole> roles = provider.readRoles(token().claim("role", "authenticated").build());

        assertThat(roles).containsExactly(AppRole.USER);
    }

    @Test
    void readRoles_adminInAppMetadata_returnsUserAndAdmin() {
        Set<AppRole> roles = provider.readRoles(tokenWithRoles(List.of("admin", "unknown", 1)));

        assertThat(roles).containsExactlyInAnyOrder(AppRole.USER, AppRole.ADMIN);
    }

    @Test
    void readRoles_adminInUserMetadata_ignoresIt() {
        Jwt jwt = token().claim("role", "authenticated").claim("user_metadata", Map.of("roles", List.of("admin"))).build();

        Set<AppRole> roles = provider.readRoles(jwt);

        assertThat(roles).containsExactly(AppRole.USER);
    }

    @Test
    void readRoles_rolesNotAList_returnsOnlyUser() {
        Set<AppRole> roles = provider.readRoles(tokenWithRoles("admin"));

        assertThat(roles).containsExactly(AppRole.USER);
    }

    @ParameterizedTest
    @ValueSource(strings = {"anon", "service_role"})
    void readRoles_notAnAuthenticatedUser_returnsEmpty(String role) {
        Set<AppRole> roles = provider.readRoles(token().claim("role", role).build());

        assertThat(roles).isEmpty();
    }

    @Test
    void readRoles_anonymousUser_returnsEmpty() {
        Set<AppRole> roles = provider.readRoles(token().claim("role", "authenticated").claim("is_anonymous", true).build());

        assertThat(roles).isEmpty();
    }

    @Test
    void readAuthTime_moreLogins_returnsMostRecentIgnoringRefresh() {
        Jwt jwt = tokenWithMethods(List.of(
                Map.of("method", "otp", "timestamp", LOGIN - 60),
                Map.of("method", "password", "timestamp", LOGIN),
                Map.of("method", "token_refresh", "timestamp", LOGIN + 60)));

        Optional<Instant> authTime = provider.readAuthTime(jwt);

        assertThat(authTime).contains(Instant.ofEpochSecond(LOGIN));
    }

    @Test
    void readAuthTime_methodsWithoutTime_returnsEmpty() {
        Optional<Instant> authTime = provider.readAuthTime(tokenWithMethods(List.of("password")));

        assertThat(authTime).isEmpty();
    }

    @Test
    void readAuthTime_noMethods_returnsEmpty() {
        Optional<Instant> authTime = provider.readAuthTime(token().build());

        assertThat(authTime).isEmpty();
    }
}
