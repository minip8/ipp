In a beach game you have a bag of shells. Shell `i` is of kind `kinds[i]` and is worth `points[i]`. You lay **all** shells on the sand, one at a time, in any order you like.

When you lay a shell, you score its points times the number of **different kinds** now on the sand. The shell you have just laid counts too.

Return the **highest** total score.

**Example**

```
kinds  = [4, 9, 4, 7]
points = [5, 2, 1, 6]
answer = 38
```

One best order:

| shell | kind | points | kinds on the sand | score |
|---|---|---|---|---|
| 2 | 4 | 1 | 1 | 1 |
| 1 | 9 | 2 | 2 | 4 |
| 3 | 7 | 6 | 3 | 18 |
| 0 | 4 | 5 | 3 | 15 |

**Constraints**

- `1 <= kinds.length == points.length <= 10^5`
- `1 <= kinds[i] <= 10^9`
- `1 <= points[i] <= 10^4`
