A feed can be read only once: each value it hands out is gone from the feed. Several consumers each want to see **all** of its values, at their own speed. Write a function `fanOut(source, n)` that returns `n` readers. Each reader gives every value of the feed from the first one on, in order, no matter what the other readers do.

Values are large and the feed is slow, so:

- **Pull late.** `fanOut` itself takes nothing from the feed. A read asks the feed for one value, and only if no reader has been given that value before.
- **Ask once about the end.** When the feed has said that it is finished, never ask it again. Every reader reports the end when it gets there, and again on each later read.
- **Let go early.** As soon as all `n` readers have read a value, your code must no longer hold it.

A read should take **O(1)** time on average, however many readers there are.

**The interface**

| | Python | C++ |
|---|---|---|
| the feed | an iterator: `next(source)` gives a `Value` or raises `StopIteration` | `source()` returns a `Value`, which is null at the end |
| a reader | an iterator with `__next__`, which raises `StopIteration` at the end | `next()` returns a `Value`, which is null at the end |

`Value` stands for a large object. Hand it on as you got it; a copy of the reference (Python) or of the shared pointer (C++) is fine, and holds the same object. Do not use `itertools.tee`, which lets go of values later than allowed here.

**How the tests work**

The feed is the list `values` played `times` times in a row. Readers are numbered from `0`.

| test operation | what it does |
|---|---|
| `read(reader)` | reads once and returns the number in the value, or `-1` at the end |
| `readMany(reader, count)` | reads `count` times, stopping early at the end, and returns the sum of the numbers |
| `pulls()` | how often the feed has been asked so far, including the time it said it was finished |
| `held()` | how many of the values handed out by the feed still exist |

**Example**

```
values = [5, 8], times = 1, n = 2
pulls()   -> 0
read(0)   -> 5
read(0)   -> 8
held()    -> 2     reader 1 still needs both
read(1)   -> 5
pulls()   -> 2
held()    -> 1
read(0)   -> -1
read(1)   -> 8
read(1)   -> -1
pulls()   -> 3     two values and the end
```

**Constraints**

- `0 <= values.length <= 1000`, `0 <= values[i] <= 10^6`, `1 <= times <= 1000`, `1 <= n <= 1000`
- At most `2000` test operations and `2 * 10^5` reads in one test; `1 <= count`
- No reader is destroyed before the test ends
