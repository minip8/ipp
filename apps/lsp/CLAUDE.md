# apps/lsp

Runs clangd and Pyright for the pads: one process per connected editor, behind the API's
`/ws/pads/:id/lsp`. The protocol is `packages/contracts/src/lsp.ts`.

- The input is hostile and the servers are native parsers. The browser never speaks LSP: it cannot
  name a file, a flag or a setting. Translate answers field by field (`src/translate.ts`); a path
  must not reach the browser.
- Nothing is written to disk and no secret may be put in this container's environment. It has no
  network: do not add a dependency that needs one.
- Memory is the scarce resource (`LSP_MEMORY_MB`, below the container's `mem_limit`). A server that
  does not fit is refused and the editor falls back to words from the file. `reserveMb` is measured:
  clangd with `<bits/stdc++.h>` about 300 to 430 MB, Pyright about 150 MB.
- No Java: jdtls needs about 1 GB per editor.
- clangd's flags follow the judge's `CXXFLAGS`, and the image's libstdc++ its GCC major version.

The C++ test is skipped where clangd is not installed, which includes CI.
