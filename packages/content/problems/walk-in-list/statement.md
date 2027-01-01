A noodle bar takes no reservations. Groups put their name on a list at the door, and some give up before a table is free. Write the list.

- `WalkInList()` starts with nobody waiting.
- `join(id, size)` adds group `id` with `size` people at the end of the list and returns `true`. If group `id` is already waiting, it changes nothing and returns `false`.
- `leave(id)` takes group `id` off the list and returns `true`, or returns `false` if it is not waiting.
- `seat(capacity)` is called when a table with `capacity` chairs becomes free. Of all waiting groups with `size <= capacity`, it takes the one that joined **first** off the list and returns its `id`. If no waiting group fits, it returns `-1`.

A table takes one group only, even if chairs stay empty. A group that has left or been seated may join again later, with any size, and then starts at the end of the list.

Groups give up often, so `leave` must be fast however long the list is.

**Example**

```
WalkInList()
join(31, 5)  -> true
join(12, 2)  -> true
join(44, 3)  -> true
seat(4)      -> 12      group 31 is too big for this table
leave(31)    -> true
leave(31)    -> false   no longer waiting
seat(6)      -> 44
seat(6)      -> -1      nobody is left
```

**Constraints**

- `0 <= id <= 10^9`
- `1 <= size, capacity <= 20`
- At most `10^5` calls
