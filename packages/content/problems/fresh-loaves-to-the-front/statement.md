A bakery keeps its bread on shelves one behind the other. Shelf 1 is at the front, and shelf `i` has room for `2^i` loaves: 2, 4, 8, ... Write the program that decides which loaf goes where and which one is sold next.

A loaf shelved at time `t` with the number `keep` is **fresh** from `t` until just before `t + keep`. Then it is **stale** until just before `t + 2 * keep`. From `t + 2 * keep` on it is gone: its place and its `id` are free again.

One loaf is **fresher** than another if its `t + keep` is later; if these are equal, the one with the smaller `id` is fresher. This also orders the stale loaves among themselves. The **stalest** loaf of a shelf is the last in this order.

- `BreadShelves(shelves)` sets up that many empty shelves.
- `shelve(time, id, keep)` puts a loaf on the shelf **nearest to the front that has room** and returns `true`. It returns `false` and changes nothing if all shelves are full or a loaf with this `id` is on any shelf.
- `sell(time, count)` first tidies up, once, and then sells up to `count` loaves one after the other. It stops early when no loaf is left. It returns one string for each loaf sold, in that order: `"<id>:fresh"` or `"<id>:stale"`.

**Tidying up** goes through shelves 1, 2, 3, ... up to the last but one. As long as **fewer than half** of the loaves now on the shelf are fresh and the shelf right behind it has a fresh loaf, the stalest loaf of the shelf and the freshest loaf of the shelf right behind it change places.

**Selling one loaf**

1. Take the freshest loaf of the first shelf that is not empty.
2. This leaves a gap. The freshest loaf of the **nearest shelf behind it that is not empty** moves into the gap. That leaves a gap further back, which is filled in the same way, and so on until all shelves behind the gap are empty.

Only a sale moves loaves forward like this. The place of a loaf that is gone simply stays empty until `shelve` uses it.

**Example**

```
BreadShelves(2)               room for 2 and 4 loaves
shelve(0, 11, 10)  -> true    shelf 1
shelve(0, 12, 8)   -> true    shelf 1
shelve(5, 13, 20)  -> true    shelf 2
shelve(6, 14, 5)   -> true    shelf 2
shelve(6, 11, 9)   -> false   loaf 11 is still there
sell(12, 2)        -> ["13:fresh", "14:stale"]
shelve(16, 12, 3)  -> true    the old loaf 12 is gone since 16
sell(17, 5)        -> ["12:fresh", "11:stale"]
```

At time 12 only loaf 13 is fresh. Shelf 1 has no fresh loaf among its two, so its stalest, 12, changes places with 13. Then 13 is sold, and the freshest loaf of shelf 2 moves forward. That is 14, which turned stale at 11, later than 12. It is also fresher than 11, so it is sold next, and 12 moves forward.

**Constraints**

- `1 <= shelves <= 12`
- `0 <= time <= 10^9`, never decreasing from one call to the next
- `1 <= id, keep <= 10^9`, `1 <= count <= 10^4`
- At most `10^4` calls
