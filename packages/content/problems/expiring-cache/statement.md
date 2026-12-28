Build a cache with room for `capacity` entries, in which every entry has its own lifetime.

- `ExpiringCache(capacity)` creates an empty cache.
- `set(time, key, value, ttl)` stores `value` under `key`. The entry is **live** at every time `t` with `time <= t < time + ttl`, and gone after that.
  - If `key` is live, its value and lifetime are replaced. Nothing else changes.
  - If `key` is not live and `capacity` other entries are, the live entry whose last `set` was **longest ago** is evicted first.
  - It returns the evicted key, or `-1` if nothing was evicted.
- `get(time, key)` returns the value if the key is live, or `-1`.
- `size(time)` returns the number of live entries.

Only `set` makes an entry recent; `get` does not. An expired entry takes up no room and is never the one evicted.

Every call carries the current time, which never decreases. No call may look through the whole cache.

**Example**

```
ExpiringCache(2)
set(0, 1, 10, 100)  -> -1
set(1, 2, 20, 5)    -> -1
get(5, 2)           -> 20
get(6, 2)           -> -1    lived from 1 until 6
set(7, 3, 30, 50)   -> -1    key 2 has expired, so there is room
set(8, 1, 11, 100)  -> -1    key 1 is replaced and is now the most recent
set(9, 4, 40, 50)   -> 3
size(9)             -> 2     keys 1 and 4
```

**Constraints**

- `1 <= capacity <= 10^5`
- `0 <= time <= 10^9`, `1 <= ttl <= 10^9`; keys and values are between `0` and `10^9`
- At most `10^5` calls
