# interview++

Practice for quant and software interviews in the browser: coding pads (C++, Python, Java) with an AI
interviewer that speaks up on its own, quant question banks, fundamentals quizzes and assessment games.

| Path | What |
|---|---|
| `apps/web` | Next.js frontend |
| `apps/api` | Hono API, auth, WebSockets, collaborative editor server, hosts the interviewer |
| `apps/lsp` | Language servers (clangd, Pyright) for the pads |
| `apps/vscode` | VS Code extension: solo practice run on the user's machine |
| `apps/companion` | The same in a window beside Zed or another editor |
| `apps/judge`, `crates/*` | Rust judge: class extraction, driver, sandboxed execution |
| `infra/sandbox` | One Docker image per language |
| `packages/contracts` | Shared Zod schemas and cross-language fixtures |
| `packages/db` | Drizzle schema, migrations, seed |
| `packages/interviewer` | Prompts, the speak / stay-silent policy, model clients |
| `packages/practice` | Local practice: the interview, the test runner, the agents |
| `packages/content` | Coding problems, quiz questions, games |

[Architecture and security](docs/ARCHITECTURE.md) · [Deployment](docs/DEPLOY.md) ·
[Judge](apps/judge/README.md) ·
[VS Code extension](docs/VSCODE.md) · [Beside Zed](docs/COMPANION.md) · each package's rules are in its `CLAUDE.md`

## Running locally

Needs Node 22+, pnpm, Docker and a Rust toolchain.

```sh
cp .env.example .env            # no AI key here: each user adds their own in the app
pnpm install
pnpm infra:up                   # Postgres and Redis
pnpm db:migrate && pnpm db:seed
infra/sandbox/build.sh          # first time, and after changing the images
cargo build --release -j 4

# three processes, and a fourth for completion and live errors (C++ needs clangd installed):
pnpm --filter @ipp/api dev
SANDBOX_RUNTIME=runc JUDGE_ALLOW_INSECURE_RUNTIME=1 target/release/judge
pnpm --filter @ipp/web dev      # http://localhost:3000
pnpm --filter @ipp/lsp dev
```

`runc` is for development only. **Before anyone you do not trust can reach the site, run the judge
under gVisor (`SANDBOX_RUNTIME=runsc`) on its own host.**

Checks: `pnpm typecheck && pnpm lint && pnpm test`, and `cargo test -j 4`.

## Licence

[MIT](LICENSE).
