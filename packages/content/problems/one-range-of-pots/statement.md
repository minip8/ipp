A nursery wants to repot all its plants. Plant `i` needs a pot of at least `plants[i]` millilitres.

Several potteries each offer a range of pots. `ranges[r]` lists the sizes in range `r`, in millilitres and in no particular order. The nursery buys from **one** range only, but as many pots of each size as it likes. Every plant gets its own pot, the **smallest** one in the range that is big enough for it.

The **spare room** of a plant is the size of its pot minus the size it needs. Return the index of the range for which the spare room of all plants together is smallest. If several ranges are equally good, return the lowest index. If no range has a big enough pot for every plant, return `-1`.

**Example**

```
plants = [300, 800, 500]
ranges = [[1000, 500], [400, 600, 700], [900, 350, 600]]
answer = 2
```

- Range 0: the pots are 500, 1000 and 500, with `200 + 200 + 0 = 400` to spare.
- Range 1 has no pot for the plant that needs 800.
- Range 2: the pots are 350, 900 and 600, with `50 + 100 + 100 = 250` to spare.

**Constraints**

- `1 <= plants.length <= 10^5`
- `1 <= ranges.length`, `1 <= ranges[r].length`, and there are at most `10^5` sizes in all ranges together.
- `1 <= plants[i], ranges[r][k] <= 10^9`
- A size may be listed twice in a range.
