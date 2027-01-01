An ice rink sells passes. `passes[i] = [first, last]` is a pass that is valid on every day from `first` to `last`, **including both**. Several passes may have the same days; each of them counts.

Build `PassBook(passes)`:

- `most()` returns the largest number of passes that are valid on one and the same day.
- `valid(days)` returns an array with, for each entry of `days`, the number of passes valid on that day. The days come in any order and may repeat.

**Example**

```
PassBook([[3, 9], [5, 5], [5, 12], [9, 14]])
most()                     -> 3
valid([9, 5, 10, 15, 1])   -> [3, 3, 2, 0, 0]
```

On day 5 the first three passes are valid. On day 9 the first pass is in its last day and the fourth in its first, so together with the third that makes three again.

**Constraints**

- `1 <= passes.length <= 10^5`, `0 <= first <= last <= 10^9`
- `0 <= day <= 10^9`, and at most `10^5` days over all calls of `valid`
- At most `100` calls
