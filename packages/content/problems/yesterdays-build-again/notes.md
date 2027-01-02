**What this is testing**
Reading a small system and asking one question: does the cache key contain everything that the result depends on? Ask for an explanation of the phases before any change.

**The faults**
| where | what is wrong | effect |
|---|---|---|
| `_key` | the flags are missing | other flags, old artifact |
| `_key` | the names of the dependencies, not their artifacts | a change in a dependency does not reach the targets that need it |
| `_key` | the parts are joined without anything between them | different inputs give the same key: flags `-a`, `-b` and the single flag `-a-b`, or `a.c` with the text `1` followed by an empty `b.c`, and an empty `a.c` followed by an empty `1b.c` |
| `_run` | a failed result goes into the cache | the next build of the same thing reports a hit and gives nothing, without the error message |
| `build` | `artifacts` is not emptied | the second build in the life of the server returns the old result and looks at nothing |

**What is right**
- The compiler version and the name are in the key.
- The comment is part of the key but not of the artifact. So a new comment in `lib` makes `lib` build again with the same artifact, and the targets that need `lib` still get a hit. The rules ask for exactly this.
- The other dependencies are built even if one has failed. Each belongs in the log.
- Joining the flags with blanks inside the artifact is safe, because flags have no blanks.

**Common wrong turns**
- Emptying the cache at every change. The results are right, but going back to an earlier state must be a hit.
- Putting the dependencies' **keys** into the key. Then a comment in `lib` rebuilds everything above it.
- Sorting flags or sources in the key. Their order is part of the rules.
- Repairing one missing input and stopping. Go through the list: name, compiler, flags, paths, texts, dependencies.

**Hint ladder**
1. Which values does `_compile` read? And `_package`? Which of them are in the key?
2. `lib` changes and `app` does not. What is different in the key of `app`?
3. Which state lives longer than one build, and which should not?
4. Can two different lists of parts give the same text?

**Follow-ups**
- The fetch itself fails, because the cache is on another machine. (Treat it as a miss. A cache must never break a build.)
- Two machines build the same target at the same moment. (Harmless if building always gives the same artifact: both write the same value under the same key. Write to a temporary name and rename.)
- Builds of unreviewed changes share the cache with the main branch. What can go wrong? (Whoever can write to the cache can put a wrong artifact under a right key. Let only trusted builds write, or keep separate caches.)
- The cache grows for ever. What do you throw away? (What has not been used for longest; a missing entry costs time only.)
- The compiler puts the time of the build into the artifact. What follows? (The same inputs give different artifacts, and everything above is built again whenever an entry is missing.)
- How would you find a dependency on a cycle? (Mark targets as "being built"; meeting such a mark again is a cycle.)
