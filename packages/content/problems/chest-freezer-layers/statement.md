A soup kitchen stores tubs of food in chest freezers. Each freezer has layers, one on top of the other. From the **top** down they hold at most 1, 2, 3, 5, 8, ... tubs: each number after the first two is the sum of the two before it.

- `ChestFreezers(layers)` sets up empty freezers numbered from 0. Freezer `i` has `layers[i]` layers.
- `stow(time, freezer, id, weight, keep)` puts a tub into the **deepest layer that is not full** and returns `true`. It returns `false` and changes nothing if there is no freezer with that number, if the freezer is full, or if a tub with the same `id` is in **any** freezer.
- `serve(time, freezer, count)` takes out up to `count` tubs, one after the other, and stops early if the freezer is empty. It returns the ids of the tubs that are still good, in the order in which they were taken out. If there is no freezer with that number it returns an empty list.

Each tub is taken out like this:

1. Look at the highest layer that has any tubs. All its tubs are within reach. If it is **less than half full**, all tubs in the layer directly beneath it, if there is one, are within reach too.
2. Take the **heaviest** tub within reach, and among equally heavy ones the one with the smallest id.
3. If that tub came from the layer beneath, the **lightest** tub of the layer above drops into the gap. Among equally light ones it is the one with the largest id.

A tub stowed at time `t` is good up to and including `t + keep`. Nobody checks this until the tub is taken out: until then, a tub that is too old keeps its place and its id. When it is taken out it is thrown away. It is then left out of the returned list, but it does **count** as one of the `count` tubs.

**Example**

```
ChestFreezers([4, 1])          freezer 0 holds 1, 2, 3 and 5 tubs; freezer 1 holds 1
stow(0, 0, 21, 4, 90)  -> true
stow(0, 0, 22, 9, 90)  -> true
stow(0, 0, 23, 6, 90)  -> true
stow(0, 0, 24, 2, 90)  -> true
stow(0, 0, 25, 9, 10)  -> true     the bottom layer is full
stow(1, 0, 26, 3, 90)  -> true     goes into the layer that holds 3
serve(20, 0, 2)        -> [22]
stow(21, 1, 23, 5, 9)  -> false    tub 23 is in freezer 0
stow(21, 1, 25, 5, 9)  -> true     the old tub 25 is gone
stow(22, 1, 27, 5, 9)  -> false    freezer 1 is full
serve(30, 1, 3)        -> [25]     good until 30
```

In the first `serve`, tub 26 is alone in a layer for 3, so the bottom layer is within reach. Tub 22 is taken, and 26 drops into its place. The bottom layer is now the highest one with tubs, and 25 is its heaviest. It was good until 10, so it is thrown away.

**Constraints**

- `1 <= layers.length <= 1000`, `1 <= layers[i] <= 25`
- `0 <= time <= 10^9`, never decreasing from one call to the next
- `0 <= freezer <= 10^4`, `1 <= id, weight, keep <= 10^9`, `1 <= count <= 10^5`
- At most `10^5` calls
