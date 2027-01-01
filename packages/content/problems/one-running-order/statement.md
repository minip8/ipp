The running order of a festival is lost. Each stagehand remembers some of the acts, in the order in which they played. An act is known by its number, and `lists[i]` is what stagehand `i` remembers. Nobody lists an act twice, but different stagehands may remember the same act.

A **running order** contains every act that is on any list exactly once, and no others. The acts of each list appear in it in the order of that list, but other acts may come between them.

- `RunningOrder(lists)` takes all the lists.
- `merged()` returns a running order. If there are several, it returns the **lexicographically smallest**: the one with the smaller act number at the first place where they differ. If there is none, because the lists contradict each other, it returns an empty list.
- `isOnly()` returns `true` if there is exactly one running order, and `false` if there are several or none.

The methods may be called in any order and more than once.

**Example**

```
RunningOrder([[4, 9, 2], [9, 7, 2]])
merged()  -> [4, 9, 7, 2]
isOnly()  -> true

RunningOrder([[5, 1], [3, 1]])
merged()  -> [3, 5, 1]
isOnly()  -> false     [5, 3, 1] is possible too
```

**Constraints**

- `1 <= lists.length <= 10^5`, and no list is empty
- All lists together have at most `10^5` entries
- `1 <= lists[i][j] <= 10^9`
- At most `10` calls
