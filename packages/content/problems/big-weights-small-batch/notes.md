**What this is testing**
Whether the candidate knows what a processor does well, and can say which of the possible improvements matters first. The product itself takes five minutes.

**Approaches**
- Row times column (`i, j, k`): right, and too slow. The inner loop walks down a column of `b`. With 2048 columns each step is 8 KB, so every read is in another cache line and another 4 KB page.
- Expected: order `i, k, j` (or `k, i, j`). The inner loop adds `a[i][k]` times row `k` of `b` to row `i` of `c`. Both are read from left to right, and the compiler can turn the loop into vector instructions. On our machine this was more than ten times as fast.
- Copy `b` into a transposed matrix first, then take row times row. Also fast enough; costs a second copy of `b`.
- Blocks: work on a part of `b` that fits in the cache, for all rows of `a`, before going to the next part. Here it gains little over `i, k, j`; it matters more when all three matrices are large. The order inside a block still counts: with `i, j, k` inside blocks of 32 it took about 1 s, at or over the limit, as it still walks down columns of `b`.

**Common wrong turns**
- `j, k, i` or `k, j, i`: the inner loop walks down columns of `a` and `c`. With these sizes it is no better than `i, j, k`.
- Adding into `c` without clearing it.
- Mixing up `inner` and `cols` in an index. Square examples do not show it.
- Starting with threads or hand-written vector code while the loop order is still wrong.
- Signed `int`: overflow is undefined. Unsigned wraps.

**Hint ladder**
1. In your inner loop, how far apart in memory are two values of `b` that are read one after the other?
2. How many of the values in a loaded cache line do you use before the line is thrown out?
3. The three loops can be in any order. Which one makes all steps of the inner loop short?

**Follow-ups**
- What can the compiler do alone? It may swap loops or use vectors only if it can prove that the result stays the same: that `c` does not overlap `a` or `b` (or it tests this while running; `__restrict` promises it), and that the order of the additions does not matter.
- The same with `float`. In `i, k, j` each element of `c` still gets its sum in the same order, so vectors are allowed. In `i, j, k` the sum is one long chain, and the compiler may not split it unless told so (`-ffast-math` or `-fassociative-math`).
- Why are sizes that are powers of two often the worst? Steps of 8 KB fall into the same set of a typical 32 KB first-level cache, so values push each other out although the cache is nearly empty.
- Where next: several rows of `b` at a time, so that `c` is loaded and stored less often; packing blocks into one piece; a small kernel for the registers; then threads, one range of rows of `c` for each.
- How would you measure it, and which counters would show that memory is the problem?
