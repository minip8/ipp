At a village festival you get a prize for dancing **exactly** `total` dances. There is a list of dances, numbered from 0, and the teacher shows them only in that order: you can learn dance `i` only after you have learned all dances before it.

- The **first** time you dance dance `i`, you learn it on the way. That takes `learn[i] + dance[i]` seconds and counts as one dance.
- Every later time it takes `dance[i]` seconds and counts as one dance again.

You may repeat any dance you have learned, as often as you like and at any moment. You do not have to learn the whole list.

Return the smallest number of seconds in which you can dance `total` dances.

**Example**

```
learn  = [6, 1, 9]
dance  = [5, 3, 1]
total  = 4
answer = 21
```

Dance 0 for the first time (11 seconds), then dance 1 for the first time (4), then dance 1 twice more (3 + 3).

**Constraints**

- `1 <= learn.length <= 10^5`, and `dance` has the same length
- `0 <= learn[i] <= 10^9`, `1 <= dance[i] <= 10^9`
- `1 <= total <= 10^9`
