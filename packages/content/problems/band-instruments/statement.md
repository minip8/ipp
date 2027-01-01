A school band has a store room with one each of several instruments, numbered from `0`. Instrument `j` adds `points[j]` to the sound of the band when somebody plays it. `likes[i]` lists the instruments that pupil `i` is willing to play.

Every pupil must get exactly one instrument from their own list, and no instrument can go to two pupils. Instruments may be left over. Two ways to hand them out are different if at least one pupil gets a different instrument.

Return `[ways, best]`:

- `ways` is the number of different ways to hand out the instruments, modulo `10^9 + 7`.
- `best` is the greatest total of points over all ways. It is **not** taken modulo anything.

If there is no way at all, return `[0, -1]`.

**Example**

```
likes  = [[0, 1], [1, 2], [1]]
points = [5, 9, 2, 8]
answer = [1, 16]
```

Pupil 2 must get instrument 1. That leaves instrument 0 for pupil 0 and instrument 2 for pupil 1, which gives `5 + 2 + 9 = 16` points.

**Constraints**

- `1 <= likes.length <= 10`, `1 <= points.length <= 40`
- `0 <= likes[i].length <= points.length`; the instruments in one list are valid and different
- `0 <= points[j] <= 10^6`
