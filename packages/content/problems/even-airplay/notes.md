**Approaches**

- For every start, extend to the right while counting, and note the length whenever the highest count is `m`: O(n^2).
- Expected: count the whole log to get `m`. Then slide a window in which every count is **at most** `m`: add a play on the right, and while its song has more than `m` plays, remove plays on the left. The answer is the longest window. O(n) time, O(distinct songs) memory.

**Why "at most" is enough**
Let a longest run with every count at most `m` have, if possible, every count below `m`. It is not the whole log, because there every song has at least `m` plays. So it can be made longer by one play on one side, and every count is still at most `m`. That contradicts "longest". So the longest "at most" run has a song with exactly `m` plays.

This needs `m` to be the minimum over the whole log. For an arbitrary number `k` larger than every count, no run has a song with exactly `k` plays, while the "at most" window returns the whole log. Ask the candidate to give this argument; the code is short, and the argument is most of the question.

**Common wrong turns**

- Keeping the highest count of the window exact while it shrinks, with a heap or a count of counts. It works, but is not needed: only the song just added can have gone over `m`.
- Working out the minimum again for each window. `m` belongs to the whole log.
- Resetting the window to start after the current play when a count goes over `m`, in place of moving the start only as far as needed.
- In the example, stopping at the first run where a song reaches `m`. The run can go on with other songs.

**Hint ladder**

1. What can you work out before you look at any run?
2. If a run has a song with more than `m` plays, can a longer run around it be valid?
3. Suppose you only ask that no song has more than `m` plays. How do you find the longest such run in one pass?
4. Could that longest run have every song **below** `m`? What could you do with it then?

**Follow-ups**

- Return the run itself, the earliest if there are several: keep the start, and update only on a strictly longer window.
- `m` is given and can be any number. If no song of the whole log reaches `m`, there is no such run. Otherwise the argument above still holds: the whole log is either not allowed or has a song with exactly `m` plays.
- Count the runs in which the most-played song has exactly `m` plays: runs with at most `m`, minus runs with at most `m - 1`. Each comes from the same window, which adds `end - start + 1` runs per step.
- The log is a stream too large for memory, but can be read twice: once for the counts, then with two readers, one for each end of the window.
