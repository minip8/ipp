**Approaches**
- Expected: a queue of `(list, position)` cursors for the non-empty lists, in list order. `next()` pops the front cursor, reads its element, advances it, and pushes it back if its list has more. `peek()` reads the front cursor; `hasNext()` checks the queue is non-empty. O(1) per call, O(number of lists) extra space.
- Acceptable alternative: precompute the merged order into one array in the constructor (O(total) time and space). Fine for a static input, but ask what happens if the lists were themselves iterators over endless streams: the lazy version still works, the eager one does not.
- Cycling an index over all lists and skipping exhausted ones is O(number of lists) per call in the worst case (one long list among many short ones): the statement rules it out.

**Common wrong turns**
- `peek()` that advances the iterator, or caching a peeked value and then forgetting it in `next()`.
- Not skipping empty lists at construction, so the first `next()` reads from an empty list.
- Pushing an exhausted cursor back into the queue.

**Hint ladder**
1. What does the iterator need to remember between calls?
2. Which lists are still "in the rotation", and in what order will they be visited?
3. A queue of cursors: what do you do with the front one on `next()`?

**Follow-ups**
- Wrap arbitrary iterators (only `hasNext`/`next` available) and add `peek` on top: the classic peeking iterator, which needs a one-element buffer.
- Weighted round-robin (take w_i elements from list i per turn).
- Remove a list from the rotation in the middle of iteration.
