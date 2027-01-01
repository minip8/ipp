**Approaches**
- Expected: for each key a map from field to a list of versions `(start, end, value)`, oldest first; a removal is a version with an empty value. The current value is the last version, if `time < end`. `getAt` binary-searches the last version with `start <= asOf` and makes the same check with `asOf`. `get` is then `getAt` with the current time.
- `scan`: an ordered map from the prefix on (C++), or filter and sort (Python).
- A copy of the whole store at every write answers `getAt` at once, but costs far too much memory.

**How it is built up in an interview**

An online assessment with levels; each one opens when the tests of the one before pass.
1. `set`, `get`, `replace`, `remove`.
2. `scan`, with and without a prefix.
3. Values that expire.
4. Past states. Another version has backup and restore in its place.

The speed of writing counts more than the algorithm. A good candidate has one function that decides whether a version is there at a given time, and changes only that in level 3.

**Common wrong turns**
- Deleting expired values to clean up: level 4 needs them.
- `getAt` finds a version that has expired and goes on to the one before. Older values do not come back.
- `remove` and `replace` on an expired value must return `false`.
- A new `set` with `ttl = 0` keeps the old expiry.
- `<=` at the end of the lifetime: at `time + ttl` the value is gone.
- Walking through the versions from the front in `getAt`.

**Hint ladder**
1. Which four methods need to know whether a field holds something now? Write that once.
2. What do you lose when a write overwrites the old value?
3. The versions of one field are in order of time. How do you find the one for `asOf`?

**Follow-ups**
- Backup and restore: store the remaining lifetimes, which start to run again at the restore.
- `scan` as of an earlier time; remove only if the field holds an expected value.
- Memory: history is kept for one hour only. When can a version go?
- Many threads, or a real clock: pass the clock in, so that tests can set it.
- Keep the data across a restart. (A log of writes, and a snapshot now and then.)
