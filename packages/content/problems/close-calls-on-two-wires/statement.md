Two instruments send readings, each over its own wire. On each wire the values **grow strictly**. Report every pair of readings, one from each wire, whose values differ by **less than** `limit`, and report it as soon as both are there.

Write the function `pairUp(first, second, limit, emit)`.

- `first()` and `second()` return the next reading of their wire. If there is none yet, the call **waits**, perhaps for very long. At the end of the wire it returns null (C++) or `None` (Python), and after that the wire must not be asked again. Each wire can be asked by only one thread at a time.
- A `Reading` has one field, `value`, an integer. In C++ you get a `shared_ptr` to it.
- `emit(a, b)` reports a pair: the **values** of the reading from the first wire and the one from the second. Any thread may call it, and the order of the pairs does not matter. Report each pair once.
- `pairUp` returns when all pairs have been reported and no more can come.

**As soon as possible**

Each wire can be silent while the other goes on. As soon as both readings of a pair have been sent, `emit` must be called for it, without waiting for another reading on either wire.

**Few readings in memory**

Never keep more than `4 * limit + 4` readings at once, on both wires together; a reading of which you keep only the value counts too. So let go of a reading when it can be in no further pair. And do not read far ahead of a silent wire: if the last value of one wire is already `limit` or more above the last value of the other, the next one has no partner yet. Leave it there for now.

A thread that waits must sleep and not use the processor. You may start threads, and have to end them before `pairUp` returns.

**How the tests call it**

- `steps(feed)`: each step `[wire, value]` sends one reading on wire `1` or `2`, and `[wire, -1]` ends the wire. The next step comes when all pairs of this one have been reported. Returns the pairs that were reported in each step, sorted, and then those that came after the last step.
- `oneSilent(silent, value, count)`: the wire `silent` sends only `value` and then nothing for a while, or nothing at all if `value` is `-1`. On the other wire the readings `0` to `count - 1` are ready at once. Then both wires end. Returns the number of pairs, and by how many readings the limit for the memory was exceeded.
- `spinsWhileSilent(silent)`: whether the processor is busy while one wire has sent a reading and is silent, and the other has many ready.
- `longRun(count, gaps)`: `count` readings are ready on each wire. Reading `i` of the first wire has the value `i * gaps[0]`, and of the second `i * gaps[1]`. Returns the number of pairs, the sum of their first values, the sum of their second values, and by how many readings the limit for the memory was exceeded.

If your threads get stuck, the test ends with the time limit.

**Example**

With `limit = 3`:

| step | reported |
|---|---|
| wire 1 sends 10 | |
| wire 1 sends 11 | |
| wire 2 sends 12 | `(10, 12)`, `(11, 12)` |
| wire 2 sends 13 | `(11, 13)` |
| wire 1 sends 15 | `(15, 13)` |
| both wires end | |

**Constraints**

- `1 <= limit <= 1000`, `0 <= value <= 10^9`
- at most 20,000 readings on a wire
