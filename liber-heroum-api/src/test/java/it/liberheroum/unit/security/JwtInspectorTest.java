package it.liberheroum.unit.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import it.liberheroum.config.SupabaseConfig;
import it.liberheroum.security.JwtInspector;
import it.liberheroum.security.SupabaseIdentityProvider;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.server.ResponseStatusException;

class JwtInspectorTest {

    private static final String SUBJECT = "6f1c2a8e-3b4d-4e5f-9a0b-1c2d3e4f5a6b";

    private final JwtInspector inspector = new JwtInspector(
            new SupabaseIdentityProvider(null, new SupabaseConfig()));

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private static Jwt jwt() {
        return Jwt.withTokenValue("token").header("alg", "none").subject(SUBJECT).build();
    }

    private static void authenticate(Jwt jwt) {
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt, List.of()));
    }

    @Test
    void getSubject_jwtAuthentication_returnsSubClaim() {
        authenticate(jwt());

        String subject = inspector.getSubject();

        assertThat(subject).isEqualTo(SUBJECT);
    }

    @Test
    void getEmail_jwtWithEmailClaim_returnsEmail() {
        authenticate(Jwt.withTokenValue("token").header("alg", "none").subject(SUBJECT).claim("email", "frodo@shire.example").build());

        String email = inspector.getEmail();

        assertThat(email).isEqualTo("frodo@shire.example");
    }

    @Test
    void getEmail_jwtWithoutEmailClaim_returnsNull() {
        authenticate(jwt());

        String email = inspector.getEmail();

        assertThat(email).isNull();
    }

    @Test
    void getSubject_noAuthentication_throwsUnauthorized() {
        assertThatThrownBy(inspector::getSubject)
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    void getSubject_principalNotJwt_throwsUnauthorized() {
        SecurityContextHolder.getContext().setAuthentication(UsernamePasswordAuthenticationToken.authenticated("frodo", "n/a", List.of()));

        assertThatThrownBy(inspector::getSubject)
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    void getAuthTime_tokenWithLoginTime_returnsInstant() {
        authenticate(Jwt.withTokenValue("token").header("alg", "none").subject(SUBJECT)
                .claim("amr", List.of(Map.of("method", "password", "timestamp", 1793117403L))).build());

        Optional<Instant> authTime = inspector.getAuthTime();

        assertThat(authTime).contains(Instant.ofEpochSecond(1793117403L));
    }

    @Test
    void getAuthTime_tokenWithoutLoginTime_returnsEmpty() {
        authenticate(jwt());

        Optional<Instant> authTime = inspector.getAuthTime();

        assertThat(authTime).isEmpty();
    }
}
