# packages/db

Edit `src/schema.ts`, then `pnpm --filter @ipp/db generate --name <what_changed>`. Do not hand-edit
`drizzle/`. A new `NOT NULL` column needs a default so it applies to a populated table. The seed is
idempotent, and content removed from the repo is deactivated, not deleted. Tests use
`DB_TEST_DATABASE_URL` (default `ipp_test_db`).
