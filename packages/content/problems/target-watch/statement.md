A kiln may be opened only after its thermometer has shown the right temperature several times in a row. Readings arrive one at a time.

- `TargetWatch(target, k)` starts with no readings.
- `add(reading)` takes the next reading. It returns `true` if the **last `k` readings**, including this one, are all equal to `target`, and `false` otherwise. With fewer than `k` readings so far it returns `false`.

The thermometer runs for years: `add` must take constant time, and the memory used must not depend on `k` or on the number of readings.

**Example**

```
TargetWatch(70, 3)
add(70)  -> false    only one reading so far
add(70)  -> false
add(70)  -> true
add(70)  -> true     the last three are still all 70
add(69)  -> false
add(70)  -> false    the last three are 70, 69, 70
```

**Constraints**

- `1 <= k <= 10^9`
- `-10^9 <= target, reading <= 10^9`
- At most `10^5` calls to `add`
