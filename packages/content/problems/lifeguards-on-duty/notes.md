**Approaches**
- For every stretch, look through all shifts: O(n^2). Right, and a fair first answer.
- Minute by minute is ruled out by times up to 10^9.
- Expected: a sweep. Collect, for every time, which guards start and which end. Walk through the times in order, and keep the guards on duty with the number of their running shifts. Before the changes at a time are applied, write the stretch that ends there. O(n log n + size of the answer) with a sorted map of guards; a hash map that is sorted for each stretch is fine too.
- A min-heap of end times also works for finding the next cut, but a guard must then be removed from the middle of the list of names, so a map is needed anyway.

**How it is built up in an interview**
1. Ask what the candidate wants to know first. Good questions: is the end included, are empty stretches listed, can one guard have overlapping shifts, in which order are the guards listed? The statement answers these here. In the reported rounds they were left open, and one expected output turned out to contain an empty stretch.
2. The sweep.
3. Changes to the list of shifts while the program runs (see the follow-ups).

**Common wrong turns**
- A set of guards instead of counts: when one of two overlapping shifts of a guard ends, the guard disappears too early.
- Handling one change at a time and writing a stretch after each: gives stretches of length 0 when several changes share a minute.
- At one minute, a guard's first shift ends and the next begins. With counts the order does not matter; with a set, removing after adding loses the guard.
- Dropping the gap in the middle, or writing one before the first start.
- Joining `[10, 20, 3]` and `[20, 30, 3]`. A cut is a cut, even if nothing changes.

**Hint ladder**
1. At which minutes can the list of guards change?
2. What do you need to remember between two such minutes?
3. Guard 3 has two shifts that overlap, and the first ends. Is guard 3 still on duty? How does your program know?

**Follow-ups**
- Join neighbouring stretches with the same guards. (Compare with the last entry written. Comparing whole lists costs no more than writing them.)
- List only the stretches with fewer than `k` guards. (Counting the guards on duty is enough, so the cost no longer depends on the lists.)
- Many questions "who is on duty at minute `t`?" (Binary search over the stretches.)
- Shifts are added and removed between questions. (An ordered map from time to changes makes an update O(log n), but a question then has to walk. An interval tree finds the `k` shifts that cover a minute in O(log n + k).)
