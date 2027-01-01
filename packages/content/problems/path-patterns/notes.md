**Approaches**
- Expected: two steps. First read the pattern once into parts, each a list of options (plain text is a part with one option), and stop with `[pattern]` at the first broken rule. Then build the product: start with one empty path and, for each part, extend every path by every option, paths in the outer loop.
- Also good: split at the first group and combine each of its options with the expansion of the rest. Check the whole pattern before the first call, and expand the rest once, not once per option.

The output decides the cost; reading the pattern is linear.

**How it is built up in an interview**
1. Exactly one group, always correct.
2. Broken input: a missing bracket, brackets in the wrong order, fewer than two options.
3. Any number of groups.

Ask before giving the rules: what should happen with one bad group next to a good one, with empty options, and with `|` outside a group? Here one bad group leaves the whole pattern alone.

**Common wrong turns**
- Finding the brackets with a plain "first `[`" and "first `]`" search: `a]b[c` has both, in the wrong order.
- Comparing only the number of `[` and `]`.
- Expanding while reading, and finding the mistake at the end. By then a pattern with a hundred groups has made far too many paths.
- Dropping empty options. Some split functions do that, or lose only a last empty one.
- Splitting the whole pattern at `|`.
- Options in the outer loop and paths in the inner one: the first group then changes fastest.

**Hint ladder**
1. Solve it for one group: what are the three pieces of the pattern?
2. When do you know that the pattern is well formed? What must not have happened before that?
3. If you have all paths for the part read so far, what does the next group do to them?

**Follow-ups**
- Groups inside groups, `a[b|c[d|e]]`. Parse with a stack or recursive functions: a sequence is a product of its parts, a group is its options one after the other.
- Too many paths for memory: return an iterator. Count like an odometer with one index per group, the last one moving first; memory is then one index per group.
- Only the k-th path: the sizes of the groups are the digits of a number in mixed base, so divide from the last group to the first.
- Number ranges such as `[1..20]`, or a way to write a literal bracket. Which step of the code changes? Only the reading.
