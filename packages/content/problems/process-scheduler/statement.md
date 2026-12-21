A single CPU runs `n` processes, numbered `0` to `n - 1`, one at a time and without interruption. Process `i` may not start before time `release[i]`, runs for `duration[i]` time units, and each `dependencies[j] = [a, b]` says process `b` must **finish** before process `a` can start.

The scheduler works like this, starting at time `0`:

- A process is **ready** when all its dependencies have finished and the current time is at least its release time.
- Whenever the CPU is free and some process is ready, it starts the ready process with the **smallest release time**, breaking ties by the **smaller number**.
- If the CPU is free and nothing is ready, it waits until the next moment a process becomes ready.

Return the process numbers in the order they start. If some processes can never run (their dependencies form a cycle), return an empty array.

**Example**

```
release    = [0, 0, 2, 1]
duration   = [3, 1, 2, 1]
dependencies = [[2, 1], [3, 0]]      ->   [0, 1, 3, 2]
```

At time 0, processes 0 and 1 are ready (equal release, so 0 goes first) and 0 runs until 3. Then 1, 2 and 3 are all ready: 1 has the smallest release time and runs until 4; then 3 (release 1) runs until 5, and finally 2.

**Constraints**

- `1 <= n <= 10^5`, `0 <= dependencies.length <= 10^5`
- `0 <= release[i] <= 10^9`, `1 <= duration[i] <= 10^4`
- `0 <= a, b < n`, `a != b`; no dependency is listed twice
