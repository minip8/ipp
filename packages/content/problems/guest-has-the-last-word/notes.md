**Approaches**
- One map per level, with the levels sorted by rank: `read` asks each level in turn, O(levels). `listAll` lays all maps over each other, which visits every level and every setting. A good start; the large test has thousands of levels and sets a key only at the lowest ones, but a fast version of this can still pass, so ask for the cost.
- Expected: turn it around and store, per **key**, which levels have it, ordered by rank. In C++ a `map<int, string, greater<int>>` from rank to value: `read` takes the first entry, and the other calls are O(log levels). `listAll` takes the first entry of each key.
- Python has no ordered map: per key, a dictionary from rank to value and a heap of ranks. `remove` only touches the dictionary, and `read` first drops ranks from the top of the heap that the dictionary no longer has. Each `create` pushes one rank, and each rank is dropped at most once, so this is O(log levels) amortised.

**How it is built up in an interview**
1. `create` and `read` with a few levels.
2. `update` and `remove`, with their rules for keys that exist or do not.
3. `listAll`.
4. Many levels and many more reads than writes.

**Common wrong turns**
- Storing only the winning value per key. When the winner is removed, the next one has to be found.
- `create` refusing a key because **another** level has it. Only the level itself counts.
- Removing the last level of a key but keeping the empty entry, so `listAll` shows a key that nobody has, or crashes.
- With the heap: remove and then create the same key at the same level puts the rank in the heap twice. That does no harm, because both copies are valid as long as the dictionary has the rank. Ask the candidate to argue it.
- Returning an empty string for a missing key is this problem's rule. In real code, ask how a caller would tell "missing" from "set to nothing".

**Hint ladder**
1. What does `read` have to know: which level has which keys, or which keys are at which level?
2. For one key, in which order would you like to keep its levels?
3. What is left for that key when the guest removes the setting?

**Follow-ups**
- Remove a whole level. (Also keep the set of keys of every level, then remove them one by one. The cost is the number of its settings, times a logarithm.)
- Change the rank of a level. (Every key it has must be moved in its order.)
- Explain a value: return all levels that have the key, highest first.
- Many threads, mostly readers. (A lock for readers and writers, or an immutable snapshot of the winning values that writers replace. `listAll` must not see half of a change.)
- Tell listeners when a winning value changes. (Compare the winner before and after each call; a change at a level that loses is not reported.)
