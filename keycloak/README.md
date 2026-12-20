# Keycloak realm import

This folder is mounted into the Keycloak container at `/opt/keycloak/data/import`.

`realm-export.json` defines the whole `minicare` realm: the `doctor`, `nurse` and `patient` roles, the `minicare-api`, `minicare-web` and `minicare-dev-cli` clients, and the four persona users. Keycloak starts with `start-dev --import-realm`, so the file is imported automatically on startup.

If the realm already exists, Keycloak skips the import. To apply edits, recreate the container. In dev mode its embedded database is reset, so the realm is imported again:

```bash
docker compose up -d --force-recreate keycloak
```

See [docs/keycloak.md](../docs/keycloak.md) for what each client is for, the users table and the OIDC endpoints.
