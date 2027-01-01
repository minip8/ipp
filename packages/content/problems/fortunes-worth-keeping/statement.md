A small language model writes texts for fortune cookies, word by word. Words are numbered from `0`. `cost[a][b]` says how badly word `b` fits directly after word `a`: a small cost is a likely word, and `-1` means that `b` can never follow `a`.

Every fortune begins with the word `start`, and the word `end` finishes it. The **total** of a text is the sum of the costs of its steps. Text `A` is **better** than text `B` if its total is lower. If the totals are equal, look at the first position where the two differ: the text with the smaller word number there is better.

There are far too many texts to try them all, so the program works in rounds. It begins with a single draft, `[start]`. In each round:

1. Extend every draft by one word, in every way that is possible.
2. Of all these new texts together, keep the `width` best ones, or all of them if there are fewer. Forget the others.
3. A kept text that ends with `end` is **finished**. It is put aside and takes no part in later rounds. The other kept texts are the drafts of the next round.

The program stops after `rounds` rounds, or earlier if no draft is left. Drafts that are not finished by then are thrown away.

Return the `width` best finished texts, best first, or all of them if there are fewer. Write each as its total followed by its words: `[total, start, ..., end]`. If no text was finished, return an empty list.

**Example**

```
cost   = [[-1, -1,  1,  2,  3],
          [-1, -1, -1, -1, -1],
          [-1,  9, -1,  2, -1],
          [-1,  4, -1, -1, -1],
          [-1,  0, -1, -1, -1]]
start  = 0, end = 1, width = 2, rounds = 3
answer = [[6, 0, 3, 1], [7, 0, 2, 3, 1]]
```

| round | new texts, with totals | kept |
|---|---|---|
| 1 | `0 2` (1), `0 3` (2), `0 4` (3) | `0 2`, `0 3` |
| 2 | `0 2 1` (10), `0 2 3` (3), `0 3 1` (6) | `0 2 3`, and `0 3 1`, which is finished |
| 3 | `0 2 3 1` (7) | `0 2 3 1`, which is finished |

The text `0 4 1` would have a total of only 3, but its draft was forgotten in round 1.

**Constraints**

- `2 <= cost.length <= 100`, and every row has `cost.length` entries
- `-1 <= cost[a][b] <= 10^6`
- `0 <= start, end < cost.length`, `start != end`
- `1 <= width <= 50`, `1 <= rounds <= 50`
