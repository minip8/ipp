**Approaches**
- Brute force: the minimum of each window from scratch: O(n · k). Too slow when both are large.
- Expected: a monotonic deque of indices whose values increase from front to back. For each new index, pop from the back while the back's value is ≥ the new value (it can never be a window minimum again), push the new index, drop the front if it has left the window, and once the first window is complete the front is the window's minimum. O(n) time, O(k) space.
- Also acceptable: a sparse table (O(n log n) build, O(1) per window), a multiset (O(n log k)), or splitting the array into blocks of k with prefix and suffix minimums (O(n), no deque).

**Common wrong turns**
- Storing values instead of indices in the deque, so it is impossible to tell when the front has left the window.
- An off-by-one in the expiry check: at index i the window is `i - k + 1 .. i`, so the front has left when it is `<= i - k`.
- Reading the front before the first window is complete (k - 1 too early).
- Using a heap without lazy deletion and getting stale minimums.

**Hint ladder**
1. When a new element arrives, which earlier elements in the window can never again be the minimum of any later window?
2. Keep only the elements that might still be a minimum. In what order are their values?
3. A double-ended queue of indices: what do you remove from the back, and what from the front?

**Follow-ups**
- Answer for every k from 1 to n at once (the "max of min for every window size" problem): previous and next smaller elements with a monotonic stack, O(n).
- Streaming: the data never ends and you must report the current window's minimum after each minute.
- The window is defined by time (last k minutes with irregular timestamps) rather than a count.
