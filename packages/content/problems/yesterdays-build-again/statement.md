A build server compiles the programs of a small team. It keeps a cache, so that it need not build the same thing twice. Lately people have been getting **old programs, or none at all**, from a build that should have given them a new one. The server's code is in the editor. Find out what is wrong, measured by the rules below, and repair it.

**What the server knows**

- `setFile(path, text)` creates a file or replaces its text. `setCompiler(version)` changes the compiler.
- `setTarget(name, sources, deps, flags)` creates or replaces a target: something that can be built. `sources` are paths of files, `deps` are names of other targets that it needs, and `flags` are options for the compiler.

**What `build(name)` does**

It builds the target and everything it needs. For each target, first its dependencies are built, in the order of `deps`; a target that was already dealt with in this build is not looked at again. Then come these phases. Each writes one line to the log.

1. If one of its dependencies has failed, the target fails too: `skip app`. Nothing else happens.
2. **Fetch.** `fetch app: hit` if the cache has the artifact, which is then used, and the target is done. Otherwise `fetch app: miss`.
3. **Compile.** `compile app: ok`, or `compile app: error in main.c` for the first source with an error, and the target fails. A source has an error if the word `error` is in its text before the first `#`. What follows a `#` is a comment, and does not get into the artifact.
4. **Package.** `package app: ok`. This makes the artifact, a number that is computed from the target's name, its compiled sources and the artifacts of its dependencies.

The last line of the log is `app = <artifact>`, or `app = nothing` if the target has failed. `build` returns the log.

**When there must be a hit**

There is a hit exactly if, at any time before, a target was **built successfully** with

- the same name, compiler version and flags,
- the same sources, with the same paths and texts (comments included), and
- the same artifacts of its dependencies,

all in the same order. Otherwise there is none. In particular, going back to an earlier state gives a hit.

The way in which the artifact's number is computed is right. Leave it as it is, because the tests compare the numbers.

**Constraints**

- At most 100 targets and 500 calls in a test
- Texts consist of letters, digits, blanks and `#`; names and compiler versions of letters and digits. Each path ends in `.c` and has no other dot, and each flag starts with `-`. Flags and paths have no blanks.
- All sources and dependencies of a target exist when it is built, and no target needs itself, directly or through others.
