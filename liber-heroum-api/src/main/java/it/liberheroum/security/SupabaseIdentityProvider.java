package it.liberheroum.security;

import it.liberheroum.config.SupabaseConfig;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.retry.RetryException;
import org.springframework.core.retry.RetryPolicy;
import org.springframework.core.retry.RetryTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Slf4j
@Component
@RequiredArgsConstructor
public class SupabaseIdentityProvider implements RoleClaimsReader, AuthTimeReader, IdentityProviderAdmin {

    private static final String AUTHENTICATED = "authenticated";
    private static final String TOKEN_REFRESH = "token_refresh";
    private static final String USER_NOT_FOUND = "user_not_found";
    private static final String USER_PATH = "/admin/users/{id}";

    private final RestClient supabaseAuthClient;
    private final SupabaseConfig config;

    @Override
    public Set<AppRole> readRoles(Jwt jwt) {
        Set<AppRole> result = EnumSet.noneOf(AppRole.class);
        if (!AUTHENTICATED.equals(jwt.getClaimAsString("role")) || Boolean.TRUE.equals(jwt.getClaim("is_anonymous"))) {
            return result;
        }
        result.add(AppRole.USER);
        if (jwt.getClaim("app_metadata") instanceof Map<?, ?> metadata && metadata.get("roles") instanceof List<?> roles) {
            roles.stream()
                    .filter(String.class::isInstance)
                    .map(String.class::cast)
                    .flatMap(name -> AppRole.fromClaim(name).stream())
                    .forEach(result::add);
        }
        return result;
    }

    @Override
    public Optional<Instant> readAuthTime(Jwt jwt) {
        if (!(jwt.getClaim("amr") instanceof List<?> methods)) {
            return Optional.empty();
        }
        return methods.stream()
                .flatMap(method -> readLoginTime(method).stream())
                .max(Comparator.naturalOrder());
    }

    @Override
    public boolean userExists(String subject) {
        try {
            supabaseAuthClient.get().uri(USER_PATH, subject).retrieve().toBodilessEntity();
            return true;
        } catch (HttpClientErrorException.NotFound e) {
            if (isUserNotFound(e)) {
                return false;
            }
            throw userNotVerified(subject, e);
        } catch (RestClientException e) {
            throw userNotVerified(subject, e);
        }
    }

    @Override
    public void deleteUser(String subject) {
        RetryPolicy policy = RetryPolicy.builder()
                .maxRetries(config.getDeleteRetries())
                .delay(config.getDeleteRetryInitialDelay())
                .multiplier(2)
                .build();
        try {
            new RetryTemplate(policy).execute(() -> {
                tryDeleteUser(subject);
                return null;
            });
        } catch (RetryException e) {
            log.error("Supabase user {} could not be deleted, giving up", subject, e);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "The account could not be deleted on the authentication server, try again later");
        }
    }

    private void tryDeleteUser(String subject) {
        try {
            supabaseAuthClient.delete().uri(USER_PATH, subject).retrieve().toBodilessEntity();
        } catch (HttpClientErrorException.NotFound e) {
            if (!isUserNotFound(e)) {
                throw e;
            }
        }
    }

    private static boolean isUserNotFound(HttpClientErrorException.NotFound e) {
        return e.getResponseBodyAsString().contains(USER_NOT_FOUND);
    }

    private static ResponseStatusException userNotVerified(String subject, RestClientException cause) {
        log.error("Supabase did not say whether user {} exists", subject, cause);
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                "The account could not be verified on the authentication server, try again later");
    }

    private static Optional<Instant> readLoginTime(Object method) {
        if (method instanceof Map<?, ?> entry
                && !TOKEN_REFRESH.equals(entry.get("method"))
                && entry.get("timestamp") instanceof Number timestamp) {
            return Optional.of(Instant.ofEpochSecond(timestamp.longValue()));
        }
        return Optional.empty();
    }
}
