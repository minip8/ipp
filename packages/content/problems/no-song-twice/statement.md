A radio station promises hours without a repeated song, and listeners like to check. `played[i]` is the number of the `i`-th song the station played.

Each of `ranges` is a pair `[first, last]` and asks: were the songs from position `first` up to and including position `last` all different?

Return one answer per range, in the order of `ranges`: `true` if no song was played twice within that range, otherwise `false`.

**Example**

```
played = [8, 3, 5, 3, 9, 8]
ranges = [[0, 2], [0, 3], [2, 5], [1, 4], [3, 3]]
answer = [true, false, true, false, true]
```

- Positions 0 to 2 have songs 8, 3 and 5.
- Positions 0 to 3 and positions 1 to 4 both have song 3 twice.
- Positions 2 to 5 have songs 5, 3, 9 and 8. Song 8 was also played at position 0, but that is outside the range.
- A single song cannot repeat.

**Constraints**

- `1 <= played.length <= 10^5`
- `1 <= played[i] <= 10^9`
- `0 <= ranges.length <= 10^5`
- `0 <= first <= last < played.length`
