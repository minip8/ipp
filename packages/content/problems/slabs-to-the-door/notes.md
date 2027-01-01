**Approaches**
- Try every slab as the next one and recurse on what is left: right, but the number of calls grows exponentially.
- Expected: dynamic programming over the length. `ways[0] = 1`, and `ways[t]` is the sum of `ways[t - s]` over all slabs `s <= t`, because the last slab of a path of length `t` is one of them. O(length * slabs).
- The recursion with a memo takes the same time. With a slab of 1 cm it goes 10^4 calls deep, which Python does not allow by default.

**Why the order of the loops matters**
With the length on the outside, every path is counted by its last slab, so `20 50` and `50 20` are both there. With the slabs on the outside, the slabs are added one kind at a time and each *set* of slabs is counted once. That answers a different question, in the example 2 instead of 5.

**Common wrong turns**
- The loops the wrong way round (see above).
- `ways[0] = 0`, which makes everything 0. There is one way to lay nothing.
- Counting sets of slabs and multiplying by `k!`: equal slabs are then counted too often.
- Taking the remainder only at the end. With slabs of 1 and 2 cm the counts already pass 64 bits before a path of 1 metre.
- Indexing with a negative `t - s` when a slab is longer than the path so far. Python quietly reads from the end of the list.

**Hint ladder**
1. What can the last slab of a path be, and what is left when you take it away?
2. How many different lengths can be left over in the whole search?
3. In which order can you fill a table, so that everything you need is already there?

**Follow-ups**
- Count each choice of slabs once, whatever the order. (Put the slabs in the outer loop.)
- At most `k` slabs in a path. (One more dimension: the number of slabs so far.)
- No two slabs of the same length next to each other. (Keep the counts per last slab, and the total for each length, so a step is a subtraction.)
- The path is 10^12 cm long and no slab is longer than 50 cm. (The recurrence is linear with at most 50 terms: raise its matrix to a power.)
- Negative lengths are allowed, as a puzzle. (The number of paths can become infinite; a limit on the number of slabs is needed.)
