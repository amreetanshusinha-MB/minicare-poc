# Keycloak realm import

This folder is mounted into the Keycloak container at `/opt/keycloak/data/import`.

In **Step 2** we will add `realm-export.json` here. It will define the `minicare` realm with:

- realm roles `doctor`, `nurse` and `patient`
- the public OIDC client for the React app (Authorization Code + PKCE)
- demo users for each persona

Keycloak starts with `start-dev --import-realm`, so any realm JSON in this folder is imported automatically on startup. If the realm already exists, Keycloak skips the import. To re-import after editing the file, remove the container and start it again: `docker compose rm -sf keycloak && docker compose up -d keycloak`. In dev mode the embedded database lives inside the container, so removing the container resets it.
