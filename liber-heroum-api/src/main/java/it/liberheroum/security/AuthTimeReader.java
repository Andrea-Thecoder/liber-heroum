package it.liberheroum.security;

import org.springframework.security.oauth2.jwt.Jwt;

import java.time.Instant;
import java.util.Optional;

public interface AuthTimeReader {

    Optional<Instant> readAuthTime(Jwt jwt);
}
