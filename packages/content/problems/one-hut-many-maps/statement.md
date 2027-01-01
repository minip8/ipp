Several hiking apps list mountain huts, and the same hut often appears more than once, with a slightly different name and position. Listing `i` has the name `names[i]` and the position `spots[i] = [x, y]` in metres on a flat map.

The **score** of two names compares their sets of words. It is

`100 * (number of words in both names) / (number of words in at least one of them)`

without any rounding. A word that is repeated within a name counts once. For example, `"pine ridge hut"` and `"ridge hut"` share 2 of 3 words, so they score 66.66...

Two listings **match** if their score is **greater than** `minScore` and the straight-line distance between them is **at most** `maxDistance`. Matching listings belong to the same hut, and this carries on along a chain: if `a` matches `b` and `b` matches `c`, all three are the same hut, even if `a` and `c` do not match.

Return the groups of listings that are the same hut, as lists of indices. A listing that matches no other is a group of its own. Sort the indices inside each group in ascending order, and the groups by their first index.

**Example**

```
names       = ["pine ridge hut", "ridge hut", "the ridge hut", "pine lodge", "ridge hut"]
spots       = [[0, 0], [300, 400], [600, 800], [10, 0], [5000, 0]]
minScore    = 60
maxDistance = 500
answer      = [[0, 1, 2], [3], [4]]
```

| listings | score | distance | match |
|---|---|---|---|
| 0 and 1 | 66.66... | 500 | yes |
| 1 and 2 | 66.66... | 500 | yes |
| 0 and 2 | 50 | 1000 | no |
| 0 and 3 | 25 | 10 | no |
| 1 and 4 | 100 | about 4717 | no |

**Constraints**

- `1 <= names.length == spots.length <= 1000`
- A name has 1 to 5 words of 1 to 12 lower-case letters, with one space between words.
- `-10^6 <= x, y <= 10^6`
- `0 <= minScore <= 99`, `0 <= maxDistance <= 10^6`
