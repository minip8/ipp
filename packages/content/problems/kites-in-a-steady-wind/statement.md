Two clubs fly kites on the same beach. A judge comes by now and then and wants to know which of **our** kites hang steadily and at least as high as the best of the rival club.

`KiteField(ours, limit, rest)` starts with every kite on the ground and no wind. `ours` lists the numbers of our kites; every other number belongs to a rival kite.

- `fly(time, kite, height)` puts the kite at `height`, from the ground or from another height.
- `land(time, kite)` brings the kite to the ground.
- `setLayer(time, height, strength)` sets the strength of the wind layer centred at `height`, replacing the strength it had. Strength `0` means that there is no layer, which is how every height starts.
- `inspect(time)` returns the numbers of our kites that are steady and hang **at least as high as the highest steady rival kite**. Higher kites come first, and at the same height the smaller number first. If no rival kite is steady, the list is empty.

**Wind.** A layer centred at `a` with strength `s` is felt at every height `h`, with the force

```
s * 10000 / (10000 + (h - a) * (h - a))      rounded down
```

The wind at `h` is the sum of these forces over all layers, each rounded down on its own.

**Steady.** A kite in the air is steady at a given time if the wind at its height is at most `limit`, and at least `rest` seconds have passed

- since the kite was last moved by `fly`, and
- since the wind at its height last came down from above `limit` to `limit` or less, if that happened after the kite was moved there.

So a kite stops being steady the moment the wind gets too strong, and becomes steady again only after `rest` calm seconds. Going above `limit` and back within the same second also starts the wait again.

**Rejected calls.** The clock shows the `time` of the last accepted call. A call with a smaller `time` is rejected. So is a call that would change nothing: `fly` to the height the kite already has, `land` for a kite on the ground, and `setLayer` with the strength the layer already has. A rejected call returns `false` (`inspect` returns an empty list) and changes nothing, not even the clock. Accepted calls of the first three methods return `true`; an `inspect` that is not too early is always accepted.

**Example**

```
KiteField([1, 2], 15, 300)
fly(0, 1, 200)          -> true
fly(0, 9, 150)          -> true
inspect(299)            -> []        nobody is steady yet
inspect(300)            -> [1]
setLayer(400, 250, 20)  -> true      wind 16 at height 200, 10 at height 150
inspect(400)            -> []        rival 9 is steady, kite 1 is not
fly(450, 2, 150)        -> true
inspect(750)            -> [2]       as high as rival 9
setLayer(800, 250, 0)   -> true
fly(790, 2, 500)        -> false     too early
inspect(1099)           -> [2]
inspect(1100)           -> [1, 2]    kite 1 has had 300 calm seconds
```

**Constraints**

- `0 <= ours.length <= 300`, all different; `0 <= limit <= 10^6`, `1 <= rest <= 10^9`
- `0 <= time <= 10^9`, `1 <= kite <= 10^9`, `1 <= height <= 10^4`, `0 <= strength <= 10^6`
- At most `4000` calls, with at most `300` different kites and at most `100` different layer heights
