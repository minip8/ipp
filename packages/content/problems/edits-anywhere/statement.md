An array finds the item at an index at once, but inserting near the front moves everything behind it. A linked list inserts at once, but has to walk to the index first. Build a list that is never that slow: with `n` items in it, **looking up, inserting and deleting at any index should each take about `sqrt(n)` steps**.

- `LongList(n)` creates a list holding the numbers `0, 1, ..., n - 1` in that order. This may take time proportional to `n`.
- `get(index)` returns the item at `index`.
- `insert(index, value)` puts `value` in front of the item now at `index`. An `index` equal to the size puts it at the end.
- `erase(index)` removes the item at `index` and returns it. The items behind it move up by one.
- `size()` returns the number of items.

An occasional call may take longer, as long as the average over a long run of calls stays near `sqrt(n)`. That has to hold for **every** run of calls, such as thousands of inserts at the same index.

Do not keep all items in one built-in array or list, and do not use a ready-made rope, sorted list or tree. Using built-in arrays or lists as parts of your structure is fine.

**Example**

```
LongList(4)        0 1 2 3
insert(1, 9)       0 9 1 2 3
get(2)      -> 1
erase(0)    -> 0   9 1 2 3
insert(4, 7)       9 1 2 3 7
get(4)      -> 7
size()      -> 5
```

**Constraints**

- `0 <= n <= 10^6`, `-10^9 <= value <= 10^9`
- Every `index` is valid for its call: `0 <= index < size`, or `0 <= index <= size` for `insert`
- At most `10^4` calls
