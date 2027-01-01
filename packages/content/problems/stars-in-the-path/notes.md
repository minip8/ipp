**Approaches**
- Plain recursion over segments: on `**`, try to take zero segments, or one and stay. Right, but with several `**` it tries the same pair (pattern segment, path segment) again and again, exponentially often in the worst case.
- Expected: two levels. Split both on `/`. `matches(i, j)` says whether the pattern from segment `i` stands for the path from segment `j`: for `**` it is `matches(i + 1, j)` or (if a segment is left) `matches(i, j + 1)`, otherwise segment `i` must match segment `j` and the rest follows. Remember the results, or fill a table: at most 21 x 21 states per path. One segment against another is ordinary wildcard matching, with a table or greedily with a step back to the last `*`.
- One level: read the path character by character and keep the set of all positions in the pattern that can be reached, as the bits of one number. This is the Python reference. It costs one step per character whatever the pattern looks like.
- A trie of segments: paths with the same folders share the work, and a pattern that starts with plain segments goes straight to its folder. The set of reached pattern segments is passed down the tree. The worst case stays the same, but real folder trees share a lot.

**Cases to agree on first**
- `**` can stand for no segment, so `rain/**` matches a file called `rain`, and `**/door.wav` matches `door.wav`. Some tools decide this differently at the end of a pattern.
- `*` needs a segment to stand in: `rain/*` does not match `rain`.
- Names that start with a dot are not special here, unlike in a shell.

**Common wrong turns**
- Translating to a regular expression: `.` must be escaped, `*` is `[^/]*`, and `**` takes one `/` with it, which goes wrong at the start, at the end and with zero segments. Patterns such as `*a*a*a*b` can also make a backtracking engine very slow.
- Letting `**` stand for part of a segment, so that `**/roof` matches `sunroof`.
- Stopping when the path is used up although only `**` is left in the pattern.
- With a trie: reporting a path twice, as `**` can reach the same node in several ways, or returning the paths in the order of the tree.

**Hint ladder**
1. Forget `**` at first. What can you do with one segment at a time?
2. `**` has to decide how many segments to take. Can you make it decide about one only?
3. How many different questions (rest of the pattern, rest of the path) can there be?

**Follow-ups**
- Many more paths, added and removed over time, and most patterns start with a plain folder name: the trie.
- Groups such as `{wav,mp3}` or `[0-9]`. (Ranges fit into the test of one character. Groups can be written out as several patterns first; then remove duplicates from the result.)
- Ignore files: a list of patterns where a later one may allow again what an earlier one excluded. (The last pattern that matches decides.)
- Return the best 20 only. (Stop after the 20th match, as the order is that of `paths`.)
