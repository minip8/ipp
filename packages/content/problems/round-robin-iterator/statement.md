Several feeds each produce a list of integers. Write an iterator that merges them **round-robin**: one element from the first list, one from the second, and so on to the last list, then back to the first, skipping any list that has run out (or was empty from the start).

- `RoundRobinIterator(lists)` creates the iterator, positioned before the first element.
- `hasNext()` returns whether any element is left.
- `peek()` returns the next element **without** consuming it.
- `next()` returns the next element and moves past it.

`peek()` and `next()` are only called when `hasNext()` would return `true`. Every call should take **O(1)** time (amortised is fine), independent of how many lists have run out.

**Example**

```
lists = [[1, 2, 3], [], [4], [5, 6]]

next()     -> 1
next()     -> 4
peek()     -> 5
next()     -> 5
next()     -> 2      (the second list is empty and the third has run out)
next()     -> 6
hasNext()  -> true
next()     -> 3
hasNext()  -> false
```

**Constraints**

- `1 <= lists.length <= 10^4`, at most `10^5` elements in total
- `-10^9 <= lists[i][j] <= 10^9`
- At most `2 · 10^5` calls in total
