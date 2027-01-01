The editor starts with a working cache that always evicts the least recently used entry. Change it so that the eviction rule can be replaced while the cache is running, and so that adding another rule later does not touch the code that stores the entries.

- `RuleCache(capacity)` creates an empty cache with the rule `"lru"`.
- `get(key)` returns the value stored under `key`, or `-1`.
- `put(key, value)` stores a value. If `key` is present, only its value is replaced. If it is not and the cache is full, one entry is evicted first. It returns the evicted key, or `-1` if nothing was evicted.
- `setRule(rule)` changes the rule for all later evictions. The entries stay.

| rule | evicts |
|---|---|
| `"lru"` | the entry whose last **use** is longest ago |
| `"lfu"` | the entry with the fewest **uses**; among equals, the one whose last use is longest ago |
| `"fifo"` | the entry that was added longest ago |

Adding an entry is its first use. Every `get` that finds it and every `put` that replaces its value is one more. An evicted key that is added again starts from nothing.

A new rule judges entries by their **whole history**, including what happened while another rule was in force.

`get` and `put` must not look through the whole cache. `setRule` may.

**Example**

```
RuleCache(2)
put(1, 10)       -> -1
put(2, 20)       -> -1
get(1)           -> 10
put(3, 30)       -> 2     key 2 was used longest ago
get(1)           -> 10
setRule("fifo")
put(4, 40)       -> 1     key 1 was added before key 3
setRule("lfu")
get(3)           -> 30
get(3)           -> 30
get(4)           -> 40
put(5, 50)       -> 4     key 4 has two uses, key 3 has three
```

**Constraints**

- `1 <= capacity <= 10^4`
- Keys and values are between `0` and `10^9`
- At most `10^5` calls, of which at most `100` are `setRule`
