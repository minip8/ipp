A fence is a row of boards. `boards[i]` is the colour of board `i`, given as a number. The number is also the price: painting one board in colour `c` costs `c` coins.

The whole fence should have one colour. You can only paint in this way: choose a board `i`, take the colour `c` that it has **now**, and do one of these:

- paint **all** boards to the left of board `i` in colour `c`, for `i * c` coins,
- paint **all** boards to the right of board `i` in colour `c`, for `(n - 1 - i) * c` coins, where `n` is the number of boards.

Boards that already have colour `c` are painted again and paid for like the others. Board `i` itself is not painted. You may do this as often as you like, each time with any board.

Return the smallest number of coins for which all boards get the same colour. If they already have the same colour, that is `0`.

**Example**

```
boards = [4, 4, 3, 4, 4, 4]
answer = 12
```

From board 3, paint the three boards to its left in colour 4. Every board then has colour 4, and it cost `3 * 4 = 12` coins. Using colour 3 means painting two boards on the left and three on the right, for `6 + 9 = 15` coins.

**Constraints**

- `1 <= boards.length <= 2 * 10^5`
- `1 <= boards[i] <= 10^9`
