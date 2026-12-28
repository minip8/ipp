**Approaches**
- First part (no links): split on `/`, keep a stack of names, pop on `..`. This is "simplify path" with a starting directory.
- Expected with links: after every push, look up the current path. If it is a link, replace the whole stack by the resolved destination, found by following the destination from the root by the same rules. Mark a link while its destination is being resolved; meeting a marked link is a cycle. Remember resolved links so that each is worked out once.

**Common wrong turns**
- Simplifying `..` first and applying links afterwards: `link/..` is the parent of the destination, not of the link.
- Replacing text prefixes: `/a/b` is a prefix of `/a/bc` as text.
- Counting any second visit of a link as a cycle: `link/../..` may pass the same link twice in a row quite legally.
- Names such as `...` or `.x` are ordinary names.
- Applying links only to the final path and not on the way.

**Hint ladder**
1. Solve it without links. What do you keep while reading the path?
2. When you arrive at a link, what has to change in what you keep?
3. The destination is itself a path. Do you already have code that follows a path?

**Follow-ups**
- Relative destinations, as in real file systems: they start at the directory that holds the link.
- `~` for the home directory, `cd -` for the previous one.
- Real systems do not detect cycles but give up after about 40 links. What are the trade-offs?
