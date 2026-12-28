**Approaches**
- Direct: keep a stack of names, join it into a string at every entry and count strings in a map. O(depth) per line: with 1000 open calls that is up to 5 * 10^7 characters and more. Right at small depth.
- Expected: a trie of calls. Each node is one call path, with a count, its depth and its parent. Entering a function moves to the child with that name (created if missing), returning moves to the parent. Every line takes O(1), and the answer is read off through the parents.

**How it is built up in an interview**
1. The function called most often.
2. The path entered most often.
3. The longer path wins a tie.
4. Lines of several threads mixed together, answered per thread: one current node per thread.

**Common wrong turns**
- Counting on return as well as on entry.
- Counting functions instead of paths: the same function reached another way is another path.
- Recursion: `f` calling `f` is a longer path, not the same one.
- The tie on first entry: node numbers in a trie are given in order of first entry, so comparing them settles it.

**Hint ladder**
1. What do you have to remember to know the path at any line?
2. How long can the joined path get? Do you need to build it for every line?
3. When a function returns, you are back at a path you have already seen. Can you keep something for each path?

**Follow-ups**
- Time per path instead of entries (each line carries a time), with and without the time of callees.
- The trace is broken off in the middle or misses returns.
- Too many paths for memory: keep the heavy ones approximately.
