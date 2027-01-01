**Approaches**
- Expected: one set for all fronts and one set per shelf. For each podcast: skip it if the shelf has it; if the front is not full, skip it if the front set has it, otherwise add it there; keep it. O(total ids) time and memory.
- The same with lists instead of sets is right, but quadratic.

**How it is built up in an interview**
1. Remove repeats within a shelf.
2. Remove repeats between the fronts.
3. Pinned shelves.

The rules are the whole problem. Let the candidate ask: does a skipped podcast take a place? Can it come back after the front? Does a pinned shelf block later ones? Here the answers are no, yes and no. A good candidate may notice that `0` and `-1` then do the same, so pinned shelves need no branch of their own.

**Common wrong turns**
- Cutting the first `front[i]` suggestions off and filtering those: skipped ones must be replaced by later ones.
- Putting a podcast in the shelf's own set when it is skipped because of an earlier front. It then cannot come back after the front.
- Adding every kept podcast to the front set, not only those in the front.
- Counting places by the position in the input, not by the number kept.
- Changing the input lists while walking over them.

**Hint ladder**
1. What do you need to remember about the current shelf, and what about all earlier ones?
2. How do you know whether the next kept podcast is in the front?
3. At which moment exactly does a podcast become one that later shelves must avoid?

**Follow-ups**
- A podcast skipped in the front could be moved to just after it and not lost. Keep the skipped ones in a list, and add them when the front is full or the input ends.
- Shelves are loaded one at a time while the listener scrolls down. The front set is the only state to carry over; keep it per page view.
- The front depends on the screen width, which changes when the phone is turned. Everything from the first shelf on can change, so work it out again from the suggestions and not from the result.
- Is going from top to bottom the best use of the podcasts? No: an early shelf can take one that a later shelf needs, although it had others. Filling as many front places as possible is a matching problem; the simple rule is predictable and keeps the best suggestions at the top.
