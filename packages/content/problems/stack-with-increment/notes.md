**Approaches**
- Naive: `increment` loops over the bottom k elements: O(k) per call, O(n·k) overall. Correct, but not what is asked.
- Expected (lazy increments): keep a second array `inc` alongside the stack. `increment(k, val)` adds `val` to `inc[min(k, size) - 1]` only: "everything at or below this index is owed val". `pop()` at index i returns `stack[i] + inc[i]`, then passes the debt down: `inc[i - 1] += inc[i]`, and clears `inc[i]`. Every operation O(1).
- Why it works: an increment recorded at index j applies to indices 0..j, and those elements can only leave the stack from the top, passing through index j's pop, which hands the debt to j - 1.

**Common wrong turns**
- Recording the increment at the bottom (index 0) instead of the top of the affected range.
- Forgetting to clear `inc[i]` on pop, so a later push at index i inherits an old increment.
- Clamping k to the stack size after indexing instead of before (`k` may exceed the size, and the stack may be empty: then `increment` does nothing).
- Overflow: values plus accumulated increments reach about 3·10^4 · 10^9; use 64-bit.

**Hint ladder**
1. Which elements does `increment(k, val)` touch, and when do you actually need their new values?
2. Elements only leave from the top. Could you record the increment somewhere and apply it when the element is popped?
3. Record it at the top of the affected range; when that element is popped, what happens to the debt it carried for the elements below?

**Follow-ups**
- `increment` on the **top** k elements instead (record at index size - k, and pass the debt *up*? It no longer works with pops alone: think about which direction elements leave).
- Add `getMin()` in O(1) as well.
- Range increments on an array with range-sum queries (difference array, Fenwick tree with range update).
