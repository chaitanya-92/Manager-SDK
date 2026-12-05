# Independent Android signing identities

This owner-only feature provisions standard Android PKCS#12 keystores, distinct RSA signing keys and public certificates for saved application IDs. It does not sign an APK, modify or authorize an engine, or enable production build jobs. Existing local-worker keys are not imported automatically. Do not use a new identity to update an APK signed by a different key.

1. Apply deploy/supabase-signing-identities.sql to the dedicated database.
2. Generate a dedicated 32-byte master key locally with `openssl rand -hex 32`. Store it in a secure password manager and configure ROOTLAB_SIGNING_MASTER_KEY in the private Render environment. Never commit or log it. Do not rotate or delete it without a tested key migration and backup.
3. Deploy and open Client projects. Save a valid configuration; select Create / view signing identity. The private key and random keystore password are AES-256-GCM encrypted in the database; only public certificate metadata is returned to the workspace.
4. Repeating the action for the same application ID returns its existing certificate. New application IDs receive independent identities. Back up the database and master key separately. Never replace an inaccessible key; restore the original backup.

The database uses a unique application ID and insert-only persistence to prevent accidental replacement even on concurrent requests. The service refuses to return metadata from unreadable encrypted records. No credentials are exposed through the frontend. This is a private single-owner workspace; multi-tenant ownership isolation is not implemented.
