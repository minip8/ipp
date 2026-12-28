# Deploying interview++

Two hosts: an **app host** (TLS proxy, web, API, language servers,
Postgres, Redis) and a **judge host** that runs untrusted code under gVisor and can reach nothing
but Redis. Files are in `infra/deploy/`.

Not proven: `setup-judge.sh` was fixed part way through its first run and has not been run start to
finish since. One sandbox test (a program freezing its own supervisor) has failed once under load.
Investigate any failure of that suite; never bypass it with `runc`.

## Before you start

- A hostname, e.g. `interview.example.com`.
- A budget alert on the cloud project.

No Anthropic key: the AI features run only on keys users save themselves.
The server takes none and never uses `ANTHROPIC_API_KEY` / `ANTHROPIC_KEY`.

## Google Cloud

```sh
infra/deploy/gcp.sh network     # prints the static IP
```

Create a DNS **A record** for the hostname pointing at that IP. In Cloudflare set it to
**DNS only** (grey cloud): Caddy obtains the certificate itself and the API's per-IP rate limits
rely on seeing the client address. (Proxying through Cloudflare later is possible but needs
Caddy's `trusted_proxies` set to Cloudflare's ranges first.)

```sh
infra/deploy/gcp.sh vms
infra/deploy/gcp.sh push        # copies the repo to /opt/ipp-src on both VMs (never .env)
```

### App host

```sh
infra/deploy/gcp.sh ssh-app
cd /opt/ipp-src && infra/deploy/setup-app.sh interview.example.com
```

The first run writes `infra/deploy/.env.prod` with generated secrets. It prints the `REDIS_URL`
for the judge. Optionally add `AI_KEY_ENCRYPTION_SECRET`
(`openssl rand -hex 32`) so users' API keys are not encrypted under `BETTER_AUTH_SECRET`, and
`AI_KEY_TTL_HOURS` (default 24); see `env.prod.example`. Changing either secret later makes the
stored keys unreadable, and users add theirs again.

### Judge host

```sh
infra/deploy/gcp.sh ssh-judge
cd /opt/ipp-src && infra/deploy/setup-judge.sh 'redis://judge:<password>@<app private ip>:6379'
```

This installs Docker, gVisor and Rust, builds the sandbox images and the judge, runs
`judge check` and the sandbox integration tests under `runsc`, and installs the `ipp-judge`
service. Then, from your machine:

```sh
infra/deploy/gcp.sh lockdown    # judge VM egress: Redis on the app host only
```

Use `gcp.sh unlock` temporarily when the judge VM needs the internet (rebuilding images, updates).

## Google sign-in (optional)

1. Google Cloud Console → APIs & Services → OAuth consent screen: user type **External**, app name,
   support email, and the default scopes (`openid`, `email`, `profile`). Publish the app; these
   scopes need no Google review.
2. Credentials → Create credentials → **OAuth client ID** → *Web application*.
   - Authorised JavaScript origin: `https://interview.example.com`
   - Authorised redirect URI: `https://interview.example.com/api/auth/callback/google`
   - For local development add `http://localhost:3000` and
     `http://localhost:3000/api/auth/callback/google`.
3. Put the client ID and secret in `.env.prod` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
   and restart ("Updating"). The button appears when both are set.

A Google sign-in whose email already has a password account is refused rather than merged
(emails are not verified, so merging would let someone pre-register another person's address).
The sign-in page tells the user to use their password instead.

## Password reset by email (optional)

Without this there is no "Forgot password?", and someone who forgets their password cannot get back in.

1. Create an account with a mail service that takes Resend's request format
   (`POST` of `{"from", "to", "subject", "text"}` with a bearer token). Resend is the default.
2. Add your sending domain there and create the DNS records it asks for (SPF and DKIM). Mail from a
   domain that is not verified is refused or lands in spam.
3. Create an API key that may only send.
4. Put these in `.env.prod` and restart ("Updating"):

   ```sh
   MAIL_API_KEY=<the key>
   MAIL_FROM="interview++ <no-reply@interview.example.com>"
   # MAIL_API_URL=<endpoint>   # only for a service other than Resend
   ```

5. Reset the password of an account of your own. The site gives everyone the same answer, so a mail
   that could not be sent shows only in the API's log (`password reset mail not sent`).

## Go-live checks

```sh
# Browser tests against the deployed site (creates two test accounts). With REAL_ANTHROPIC_KEY
# set, the test pastes that key into the "add key" dialog, runs an interview, assessment and
# grading on it, then removes it; without it only the no-key states are checked.
REAL_API=1 REAL_BASE_URL=https://interview.example.com pnpm --filter @ipp/web exec playwright test -c playwright.real.config.ts
```

- The pages carry a nonce CSP: `curl -sI https://interview.example.com/sign-in` shows
  `content-security-policy` with `'nonce-…' 'strict-dynamic'` and no `'unsafe-inline'` in
  `script-src`, a different nonce on each request.

- On the judge host, `journalctl -u ipp-judge` shows no insecure-runtime warning, and run results
  report `sandbox.runtime: "runsc"`.
- Submit a fork bomb, an infinite loop, a memory blow-up and a network connect; each gets the
  right verdict and the judge keeps serving.
- From two different networks, confirm rate limits are tracked per client address.
- Postgres backups: schedule `pg_dump` from the `postgres` container to off-host storage, or move
  to a managed database.

## Updating

```sh
infra/deploy/gcp.sh deploy <hostname>   # app host: copy the checked-out commit, build, migrate, seed, restart
```

This builds the images on the app host, which takes it ten minutes and slows the site. GitHub deploys
faster because it builds them itself ("Deploying from GitHub"). To send a commit it has built, name
the images: `IPP_IMAGES=ghcr.io/<owner>/<repo> IPP_TAG=<full commit hash>`, and while the packages are
private `IPP_REGISTRY_USER` and `IPP_REGISTRY_PASSWORD` (a token that may read packages).

After a change to `.env.prod` alone, nothing needs building:

```sh
cd /opt/ipp-src/infra/deploy && sudo docker compose --env-file .env.prod -f compose.prod.yml up -d
```

`deploy` ships the commit that is checked out (`git archive HEAD`), not the working tree, and
does not touch the judge host. Update that by hand when `crates/`, `apps/judge` or
`infra/sandbox` change:

```sh
infra/deploy/gcp.sh push
# judge host:  gcp.sh unlock; rebuild (cargo build --release, infra/sandbox/build.sh if images changed),
#              sudo install target/release/judge /opt/ipp/judge && sudo systemctl restart ipp-judge; gcp.sh lockdown
```

Both `deploy` and `push` unpack over `/opt/ipp-src` (`.env.prod` lives there, so the directory is
never replaced). `deploy` first removes from the host every file the commit's history once had and
the commit no longer has (`removed_paths` in `gcp.sh`: a deleted page would otherwise stay a
route, and one importing something since removed fails the build); it prints each one, never
touches an env file or anything the repository never tracked, and from a shallow clone removes
only what that clone's history shows (the workflow fetches the whole history for this). `push`
removes nothing, so on the judge host a file deleted from the repository stays until deleted
there.

## Deploying from GitHub

`.github/workflows/deploy.yml` runs the checks (typecheck, lint, tests) on every push and pull
request. On a push to `main` it also builds the three images beside the checks and pushes them to
`ghcr.io/<owner>/<repo>-api`, `-web` and `-lsp`, tagged with the commit's hash; when everything has
passed it runs `gcp.sh deploy` against the app host, which only pulls them. It signs in to Google
with Workload Identity Federation and to the registry with the job's own token, so the repository
holds no key and the host keeps none.

Of two merges close together, the one that is ready last does not undo a newer one that is live
already. **To roll back**, re-run the deploy job of an older run (Actions > deploy > the run > deploy
the app VM > Re-run). The database is not rolled back: migrations only go forward.

One-time setup, from a machine where `gcloud` is signed in as a project owner and its
project/zone are the ones the VMs are in:

```sh
infra/deploy/gcp.sh ci-identity <owner>/<repo>
```

It creates the service account `ipp-deploy` and an OIDC provider in the workload identity pool
`github` (created if the project has none) that only this repository's `main` branch can use.
The account may read instance details and open IAP tunnels project-wide, and log in (with sudo)
to `ipp-app` only. OS Login must already be on for the project; the script checks and does not
change it. It prints the `gh variable set` lines for the five repository variables the workflow
reads; set `IPP_SITE_HOST` to the site's hostname. Until the variables are set the deploy job
is skipped and only the checks run.

The workflow's log is public when the repository is: `setup-app.sh` is run with
`IPP_NO_SECRET_OUTPUT=1` there so it does not print the judge's Redis URL.

## Still open

Email verification is off (anyone can register any address); Redis traffic between the two hosts
is authenticated but not encrypted (private network only), and users' encrypted API keys live in
the app host's Redis (its volume and backups hold them, so treat both as secret); see "Known
limitations" in ARCHITECTURE.md for the rest.
