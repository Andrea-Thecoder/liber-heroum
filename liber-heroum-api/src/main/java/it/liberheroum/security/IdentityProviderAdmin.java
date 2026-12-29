package it.liberheroum.security;

public interface IdentityProviderAdmin {

    boolean userExists(String subject);

    void deleteUser(String subject);
}
