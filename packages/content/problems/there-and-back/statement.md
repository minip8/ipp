A ferry sails to an island and back once a day. `out[i]` is the fare to the island on day `i`, and `back[i]` is the fare home on day `i`. Both lists cover the same days.

You want to stay on the island for **at least** `nights` nights: if you leave on day `i` and come home on day `j`, then `j - i >= nights`. With `nights = 0` you may come home on the day you left, since the ferry home sails in the evening.

Return the smallest total fare for a trip there and back, or `-1` if no trip fits into the days given.

Use `O(1)` extra space.

**Example**

```
out    = [8, 5, 9, 2, 7]
back   = [1, 9, 4, 8, 6]
nights = 1
answer = 8
```

Leave on day 3 for 2 and come home on day 4 for 6. The cheapest fare home is 1, but it is on day 0, and nobody can be on the island by then. Leaving on day 1 and coming home on day 2 costs 9.

**Constraints**

- `1 <= out.length == back.length <= 10^5`
- `0 <= out[i], back[i] <= 10^6`
- `0 <= nights <= 10^5`
