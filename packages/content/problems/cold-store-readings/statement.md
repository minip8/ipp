A thermometer in a cold store sends one reading after another. Only the last `size` readings count, or all of them while there are fewer. Opening the door makes a few readings jump, so one of the reports leaves out the warmest ones.

Implement the class `ColdStore`:

- `ColdStore(size, drop)` starts without readings.
- `record(value)` takes the next reading.
- `highest()` returns the largest reading that counts.
- `average()` returns the mean of all readings that count.
- `steadyAverage()` returns the mean of the readings that count after leaving out the `drop` largest of them. If at most `drop` readings count, nothing is left and it returns `0`.

Equal readings are separate readings: with `drop = 1`, leaving out the largest of `5, 5, 2` leaves `5, 2`.

Both means are **rounded down** to a whole number, so `-2.5` becomes `-3`.

The three reports are asked for far more often than new readings arrive. They must not look through the readings: each should take constant time, and `record` should take `O(log size)` time on average.

**Example**

```
ColdStore(4, 1)
record(-20)
steadyAverage()  -> 0      one reading, and it is left out
record(-18)
record(-3)
record(-19)
highest()        -> -3
average()        -> -15    exactly -60 / 4
steadyAverage()  -> -19    exactly -57 / 3, without -3
record(-21)                -20 no longer counts
average()        -> -16    exactly -61 / 4 = -15.25
steadyAverage()  -> -20    exactly -58 / 3 = -19.33
```

**Constraints**

- `1 <= size <= 10^5`, `0 <= drop <= size`
- `-10^4 <= value <= 10^4`
- At most `10^5` calls. `highest` and `average` are only called after at least one `record`.
