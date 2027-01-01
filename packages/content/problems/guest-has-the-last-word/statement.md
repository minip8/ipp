The settings of a hotel room, such as the temperature or the language of the television, can be made at several **levels**: for the whole hotel, for one floor, by the guest, and so on. Every level has its own settings, each a key with a value, and the same key may be set at several levels.

`RoomSettings(levels, ranks)` sets up the levels without any settings. Level `levels[i]` has rank `ranks[i]`, and no two levels have the same rank. For each key, the level with the **highest rank** among those that have the key wins.

- `create(level, key, value)` adds a setting at one level. Returns `false` and changes nothing if that level already has the key.
- `update(level, key, value)` changes the value of a setting at one level. Returns `false` and changes nothing if that level does not have the key.
- `remove(level, key)` deletes a setting from one level. Returns `false` if that level does not have the key.
- `read(key)` returns the value of `key` at the winning level, or an empty string if no level has the key.
- `listAll()` returns a pair `[key, value]` for every key that at least one level has, with the value that `read` would return. The pairs are sorted by key.

There can be thousands of levels, so `read` and `listAll` should not go through all of them.

**Example**

```
RoomSettings(["hotel", "guest", "floor"], [1, 9, 4])
create("hotel", "heat", "19")   -> true
create("guest", "heat", "22")   -> true
create("floor", "heat", "20")   -> true
create("floor", "blinds", "up") -> true
read("heat")                    -> "22"
listAll()                       -> [["blinds", "up"], ["heat", "22"]]
create("guest", "heat", "23")   -> false    the guest level has this key already
remove("guest", "heat")         -> true
read("heat")                    -> "20"
update("guest", "heat", "23")   -> false    the guest level no longer has this key
```

**Constraints**

- `1 <= levels.length = ranks.length <= 10^4`, `1 <= ranks[i] <= 10^9`
- The names in `levels` are all different, and `level` is always one of them.
- Level names, keys and values have 1 to 10 characters: lowercase letters and digits. Keys are sorted as strings, and digits come before letters.
- At most `2 * 10^4` calls, and at most `10^5` pairs in all results of `listAll` together
