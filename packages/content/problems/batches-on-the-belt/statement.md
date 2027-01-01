A factory puts `n` jars on a belt. Every jar carries the number of the batch it was cooked in, and the jars stand in order of that number, smallest first. A batch fills a great many jars, so there are only a few different batch numbers.

Implement `countBatches(n, read)`. It returns how many **different** batch numbers there are.

You can only look at the jars by calling `read(i)`, which returns the batch number on jar `i`, counting from 0. A batch number is never smaller than the one on the jar before. Each call takes time, so if there are `k` different batch numbers, you may call `read` at most

```
k · (2 · ⌈log₂(n + 1)⌉ + 3)
```

times. For `n = 10^9` that is 63 calls per batch. You are not told `k`. Going over the limit, or reading outside `0 .. n - 1`, stops the test with an error.

**Example**

```
jars   = 12 12 12 12 15 31 31 31
answer = 3        the batches 12, 15 and 31
```

The samples show the belt as `batches`, a list of `[number, jars]` from the front of the belt to the back: `[[12, 4], [15, 1], [31, 3]]` for the belt above. Your function receives only `n` and `read`.

**Constraints**

- `1 <= n <= 10^9`, `1 <= k <= 1000`
- Batch numbers are between `-10^9` and `10^9`
