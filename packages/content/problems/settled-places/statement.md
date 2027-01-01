A table tennis club has `n` players, numbered `0` to `n - 1`. No two are equally strong, and the stronger player wins every match. Place `1` belongs to the strongest player and place `n` to the weakest.

You do not know the places. You only have `results`, where `results[i] = [winner, loser]` is one match that was played.

A player's place is **settled** if it is the same in every order of the players that agrees with all the results.

Return an array of length `n` in which entry `p` is the place of player `p` if it is settled, and `0` if it is not.

**Example**

```
n       = 5
results = [[3, 0], [0, 4], [0, 1], [4, 2], [1, 2]]
answer  = [2, 0, 5, 1, 0]
```

Player 3 is first, player 0 second and player 2 last. Players 1 and 4 share places 3 and 4 between them, but nothing says which of the two is stronger.

**Constraints**

- `1 <= n <= 500`, `0 <= results.length <= 5000`
- `0 <= winner, loser < n` and `winner != loser`
- The same result may be listed more than once.
- At least one order of the players agrees with all the results.
