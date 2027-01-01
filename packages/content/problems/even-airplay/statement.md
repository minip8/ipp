A radio station keeps a log of the songs it played in one day. `plays[i]` is the id of the `i`-th song.

Let `m` be the number of plays of the **least-played** song of the day. Only songs that were played at least once count, so `m >= 1`.

Find the longest run of consecutive plays in which the **most-played** song of that run is played **exactly** `m` times, and return its length. There is always at least one such run.

**Example**

```
plays  = [8, 8, 3, 8, 5, 3, 5, 8, 3, 5, 5]
answer = 9
```

Over the whole day, song 8 is played 4 times, song 3 is played 3 times and song 5 is played 4 times, so `m = 3`. In the 9 plays from index 1 to index 9, `[8, 3, 8, 5, 3, 5, 8, 3, 5]`, every song is played 3 times. A run of 10 or more plays has song 8 or song 5 in it 4 times.

**Constraints**

- `1 <= plays.length <= 10^5`
- `1 <= plays[i] <= 10^9`
