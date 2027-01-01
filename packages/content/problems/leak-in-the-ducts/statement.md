A small crawler sits in a network of air ducts, and somewhere in there may be a leak. The ducts form a grid of open and blocked cells, but you have no map: you do not know the size of the grid, where the crawler is, or whether there is a leak at all.

Implement `findLeak(move, atLeak)`. You control the crawler with two functions:

- `move(d)` tries to move it one cell, where `d` is `'U'`, `'D'`, `'L'` or `'R'` (up, down, left, right). It returns `true` if the crawler moved, and `false` if the way is blocked, in which case the crawler stays where it is.
- `atLeak()` returns whether the crawler is on the leak right now.

If the crawler can get to the leak, return `true` and leave the crawler **on the leak**. Otherwise return `false` and leave it **on the cell where it started**.

The battery lasts for **5000** calls of `move`, whether they succeed or not. One more call, or a direction other than the four, stops the test with an error. Calls of `atLeak` are free.

**Example**

```
ducts = ["..#X",
         ".#..",
         "...."]
start = [0, 1]
answer = [1, 0, 3]
```

`.` is open, `#` is blocked and `X` is the leak. Everything outside the grid is blocked. The tests show the whole map, but your function receives only `move` and `atLeak`.

The answer is shown as three numbers: `1` if your function returned `true` and `0` if it returned `false`, then the row and the column where it left the crawler.

**Constraints**

- The grid has between 1 and 20 rows and between 1 and 20 columns.
- There is at most one leak. The crawler may start on it.
