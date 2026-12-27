# interview++ beside Zed: status and plan

`apps/companion`, published to npm as `interviewpp`: the VS Code extension's panel in a browser window of its own,
because Zed's extensions cannot show one. Users run `npx interviewpp@latest`. Rules for the code are in
`apps/companion/CLAUDE.md` and `packages/practice/CLAUDE.md`.

## Decided

- Not a Zed extension: those can add languages, themes, debuggers and snippets, and no panel. Nor an agent in
  Zed's agent panel: the interview would be a chat without the problem beside it.
- `packages/practice` holds what this and the VS Code extension share. The two keep their own data on disk.
- The website shows the command with `@latest`: without it npx goes on with the version it downloaded first.

## Publishing

The first version has to be published by hand, because npm trusts a workflow only for a package that exists:

1. `pnpm --filter interviewpp run package`, then in `apps/companion` `npm login` and
   `npm publish ./interviewpp.tgz --access public`. If npm then shows only `0.0.0-stage`, the version is staged and
   waits for approval: on npmjs.com under Staged Packages, or `npm stage list interviewpp` and
   `npm stage approve <id>`.
2. On npmjs.com, in the package's settings, add a trusted publisher: GitHub Actions, repository `minip8/ipp`,
   workflow `release-companion.yml`, no environment. Under allowed actions choose `npm publish` too: without it
   the workflow may only stage a version.
3. Tag it, so that the workflow does not try this version again:
   `git tag interviewpp-v0.1.0 && git push origin interviewpp-v0.1.0`.

After that it is one button, `release-companion` under Actions, or `gh workflow run release-companion.yml`:

1. In a pull request, raise `version` in `apps/companion/package.json` and give the changelog's first heading the
   same number. Merging it publishes nothing.
2. Run the workflow on `main`. It tests on Linux, macOS and Windows, publishes the package it tested, then makes the
   tag `interviewpp-v<version>` and a release.

A published version cannot be replaced, only followed by another.

## Known gaps

- CI opens the window on macOS and Windows and solves a problem in it, but nobody has used it there by hand, nor
  with Zed.
- The account's token is in a file only the user can read, not in the system's keychain.
- Problems can be opened offline once they have been opened online, but not saved in bulk as in VS Code.
- There is no command that removes what is kept on the machine; the README says where it is.
