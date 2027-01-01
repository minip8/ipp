Write an in-memory store of records. A record has a `key` and any number of fields, each with a value. Values can expire, and the store can say what a field held at an earlier time.

Every method gets the current `time` first. Each call has a **later** time than the one before it.

- `set(time, key, field, value, ttl)` stores a value and replaces whatever the field held, its expiry included. With `ttl > 0` the value is there from `time` until just before `time + ttl`. With `ttl = 0` it never expires.
- `replace(time, key, field, expected, value, ttl)` does the same as `set`, but only if the field holds `expected` now. Returns whether it did.
- `remove(time, key, field)` removes the value. Returns `false` if the field held nothing.
- `get(time, key, field)` returns the value, or `""` if the field holds nothing.
- `scan(time, key, prefix)` returns all fields of `key` that hold a value and whose name starts with `prefix`, as strings `"field=value"` in alphabetical order of the field. An empty prefix matches every field.
- `getAt(time, key, field, asOf)` returns what the field held at the earlier time `asOf`: the answer that `get` would give at `asOf`, after any write made at exactly that time. `asOf` is never later than `time`.

An expired value is gone for every method, as if it had been removed at `time + ttl`. Older values do not come back.

**Example**

```
set(1, "cat", "name", "milo", 0)
set(2, "cat", "nap", "sofa", 10)
set(3, "cat", "age", "four", 0)
scan(4, "cat", "na")                         -> ["name=milo", "nap=sofa"]
replace(5, "cat", "age", "five", "six", 0)   -> false     it holds "four"
replace(6, "cat", "age", "four", "five", 0)  -> true
get(11, "cat", "nap")                        -> "sofa"
get(12, "cat", "nap")                        -> ""        expired at 2 + 10
remove(13, "cat", "nap")                     -> false
getAt(14, "cat", "nap", 11)                  -> "sofa"
getAt(15, "cat", "age", 5)                   -> "four"
```

**Constraints**

- `1 <= time <= 10^9`, strictly increasing; `0 <= ttl <= 10^9`; `0 <= asOf <= time`
- Keys, fields and values have 1 to 10 lowercase letters; `prefix` has 0 to 10
- At most `10^5` calls; all `scan` calls together look at keys with at most `10^6` fields in total, counting every field ever set
