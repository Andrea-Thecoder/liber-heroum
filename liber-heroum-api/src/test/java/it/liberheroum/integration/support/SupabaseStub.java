package it.liberheroum.integration.support;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.ECDSASigner;
import com.nimbusds.jose.jwk.Curve;
import com.nimbusds.jose.jwk.ECKey;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.gen.ECKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Consumer;

public final class SupabaseStub {

    public static final String SECRET_KEY = "test-secret-key";

    private static final String AUTH_PATH = "/auth/v1";
    private static final String USERS_PATH = AUTH_PATH + "/admin/users/";

    private final Set<String> users = ConcurrentHashMap.newKeySet();
    private final Set<String> deletedUsers = ConcurrentHashMap.newKeySet();
    private final ECKey signingKey;
    private final HttpServer server;

    public SupabaseStub() {
        try {
            signingKey = newKey();
            server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        server.createContext(AUTH_PATH + "/.well-known/openid-configuration", exchange -> reply(exchange, 200,
                "{\"issuer\":\"" + issuer() + "\",\"jwks_uri\":\"" + issuer() + "/.well-known/jwks.json\"}"));
        server.createContext(AUTH_PATH + "/.well-known/jwks.json", exchange -> reply(exchange, 200,
                new JWKSet(signingKey.toPublicJWK()).toString()));
        server.createContext(USERS_PATH, this::answerUsers);
        server.start();
    }

    public String url() {
        return "http://localhost:" + server.getAddress().getPort();
    }

    public String createUser() {
        String subject = UUID.randomUUID().toString();
        users.add(subject);
        return subject;
    }

    public void registerAgain(String subject) {
        deletedUsers.remove(subject);
        users.add(subject);
    }

    public boolean hasUser(String subject) {
        return users.contains(subject);
    }

    public void reset() {
        users.clear();
        deletedUsers.clear();
    }

    public String userToken() {
        return token(TestJwt.USER_SUBJECT, claims -> { }, "user");
    }

    public String userToken(String subject) {
        return token(subject, claims -> { }, "user");
    }

    public String adminToken() {
        return token(TestJwt.USER_SUBJECT, claims -> { }, "admin");
    }

    public String anonymousToken() {
        return token(TestJwt.USER_SUBJECT, claims -> { });
    }

    public String userTokenWith(Consumer<JWTClaimsSet.Builder> change) {
        return token(TestJwt.USER_SUBJECT, change, "user");
    }

    public String userTokenSignedWithAnotherKey() {
        return sign(claims(TestJwt.USER_SUBJECT, "user").build(), newKey());
    }

    private String token(String subject, Consumer<JWTClaimsSet.Builder> change, String... roles) {
        JWTClaimsSet.Builder claims = claims(subject, roles);
        change.accept(claims);
        return sign(claims.build(), signingKey);
    }

    private JWTClaimsSet.Builder claims(String subject, String... roles) {
        Instant now = Instant.now();
        JWTClaimsSet.Builder claims = new JWTClaimsSet.Builder()
                .issuer(issuer())
                .subject(subject)
                .audience(TestJwt.AUDIENCE)
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plusSeconds(600)));
        TestJwt.supabaseClaims(TestJwt.USER_EMAIL, now, roles).forEach(claims::claim);
        return claims;
    }

    private String sign(JWTClaimsSet claims, ECKey key) {
        try {
            SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.ES256).keyID(signingKey.getKeyID()).build(), claims);
            jwt.sign(new ECDSASigner(key));
            return jwt.serialize();
        } catch (JOSEException e) {
            throw new IllegalStateException(e);
        }
    }

    private static ECKey newKey() {
        try {
            return new ECKeyGenerator(Curve.P_256).keyID(UUID.randomUUID().toString()).algorithm(JWSAlgorithm.ES256).generate();
        } catch (JOSEException e) {
            throw new IllegalStateException(e);
        }
    }

    private String issuer() {
        return url() + AUTH_PATH;
    }

    // The users of @WithMockJwt are not registered here: they exist until they are deleted.
    private void answerUsers(HttpExchange exchange) throws IOException {
        String subject = exchange.getRequestURI().getPath().substring(USERS_PATH.length());
        if (!SECRET_KEY.equals(exchange.getRequestHeaders().getFirst("apikey"))) {
            reply(exchange, 401, "{}");
            return;
        }
        boolean found = switch (exchange.getRequestMethod()) {
            case "GET" -> !deletedUsers.contains(subject);
            case "DELETE" -> {
                deletedUsers.add(subject);
                yield users.remove(subject);
            }
            default -> throw new IllegalStateException("Unexpected method " + exchange.getRequestMethod());
        };
        if (found) {
            reply(exchange, 200, "{}");
        } else {
            reply(exchange, 404, "{\"code\":404,\"error_code\":\"user_not_found\"}");
        }
    }

    private static void reply(HttpExchange exchange, int status, String json) throws IOException {
        byte[] body = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, body.length);
        exchange.getResponseBody().write(body);
        exchange.close();
    }
}
