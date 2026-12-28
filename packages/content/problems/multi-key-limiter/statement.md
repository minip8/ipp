A game server limits requests by several properties at the same time, for example by player, by device and by address.

- `MultiLimiter(limits)` sets up one rule per property: `limits[j] = [most, window]` allows at most `most` accepted requests with the same value of property `j` in any `window` seconds.
- `allow(time, keys)` handles a request at `time`, where `keys[j]` is its value of property `j`. It returns `true` and **accepts** the request if every rule permits it, and returns `false` otherwise.

Rule `j` permits the request if fewer than `most` accepted requests with the same `keys[j]` have a time greater than `time - window`. Only **accepted** requests count: a rejected request must not use up anything under any rule. The same number in two different properties means two unrelated things.

**Example**

```
MultiLimiter([[2, 10], [3, 10]])
allow(1, [5, 5])   -> true
allow(2, [5, 5])   -> true
allow(3, [5, 5])   -> false    property 0 already has two requests with value 5
allow(4, [6, 5])   -> true     the rejected request did not count for property 1
allow(5, [7, 5])   -> false    property 1 now has three
allow(11, [5, 5])  -> true     the request at time 1 is out of the window
```

**Constraints**

- `1 <= limits.length <= 10`, `1 <= most <= 10^5`, `1 <= window <= 10^9`
- `0 <= time <= 10^9`, never decreasing; keys are between `0` and `10^9`
- At most `10^5` calls
