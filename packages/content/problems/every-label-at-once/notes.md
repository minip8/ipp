**Approaches**
- Naive: `writeAll` fills the array. O(n) per call, and the large test calls it thousands of times on two million labels.
- Expected: `writeAll` only remembers its number and starts a new **round** by adding 1 to a counter. Next to each label's own number, store the round in which it was written. `read` returns the label's own number if that round is the current one, and the number of the last `writeAll` otherwise.
- Also fine: a hash map of the labels written since the last `writeAll`, replaced by a new empty map on `writeAll`. Ask what happens to the old map: clearing it costs time for every entry. That is constant amortised, as each entry was paid for by one `write`, but a single call can be slow.

**Common wrong turns**
- A flag "was written by itself" per label: `writeAll` would have to reset all the flags, which is the same problem again.
- Comparing numbers instead of rounds, for example "if the label's own number differs from the last `writeAll`, it is newer".
- Counting rounds from 0 with the stored rounds also 0 is fine only if the labels' own numbers start at 0, as here. Ask why it works.
- Forgetting to store the round in `write`, so the label keeps showing the number for all.

**Hint ladder**
1. After `writeAll(7)`, what do you know about all labels without looking at them?
2. A label has its own number, and there is a number for all. What decides which one counts?
3. How can you tell which of the two was written later?

**Follow-ups**
- A key-value store instead of a fixed array, where `setAll` changes only the keys that exist. (A hash map from key to number and round. A key added later is stored with the current round, so it keeps its own number. A key that was never set is still missing.)
- The round counter overflows. (With 64 bits, never in practice. With a small counter, really rewrite all labels when it wraps around: O(n), but only once in every 2^b calls of `writeAll` for b bits.)
- Constant time for the constructor too, when memory comes with garbage in it. (Keep a list of the labels written so far and, for each label, its position in that list. A label counts as written only if its position is below the length of the list and the list names that label there. In C++, reading uninitialised memory needs care.)
- `writeRange(from, to, number)`. (A segment tree with lazy assignment, O(log n).)
- Several threads: `writeAll` changes two fields, and a reader must not see one without the other.
