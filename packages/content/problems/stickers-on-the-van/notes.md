**Approaches**
- Compare every pair: two squares meet when their centres differ by at most 2 in `x` and at most 2 in `y`. O(n^2), too slow.
- Expected: the centres are whole numbers, so a sticker can only meet stickers whose centre is one of the 25 points of the 5 x 5 block around its own. Count the stickers per centre in a hash map. For every centre with `c` stickers, add `c * (c - 1) / 2` for the pairs on the same point and `c * d` for every other point of the block with `d` stickers. Look at only 12 of the 24 neighbours, one of each opposite pair, and every pair is counted once. O(n).
- Also fine: add up the whole block for every sticker, subtract the sticker itself, and halve the total.
- Without whole numbers: sweep over `x` and keep the `y` values of the last 2 cm in an ordered structure that can count a range, such as a Fenwick tree over the sorted `y` values. O(n log n).

**Common wrong turns**
- Using 1 (half a side) as the limit for the centres instead of 2, or `<` so that touching is lost.
- Sorting by `x` and comparing with everything less than 3 cm away: many stickers in one column make that quadratic again.
- Putting stickers into coarse cells and then comparing the **stickers** of neighbouring cells. Thousands on the same point make it quadratic. The counts have to be multiplied.
- Counting every pair twice, or a sticker with itself.
- 32-bit overflow: 10^5 stickers on one point are 4,999,950,000 pairs.
- A key like `x * 1000 + y` that gives two points the same number. Coordinates can be negative and reach 10^9.

**Hint ladder**
1. What must hold for two centres if the stickers touch?
2. The centres are whole numbers. How many different centres can a sticker that touches this one have?
3. What do you need to know about each of those points, and how do you look it up quickly?
4. How do you make sure that each pair is counted once?

**Follow-ups**
- Stickers of side `s`, all the same: the block has (2s + 1)^2 points, which is too many for a large `s`. Use the sweep.
- Stickers come and go, and the number of pairs is asked for after each change: keep the map; each change costs 25 lookups.
- How many connected heaps of stickers are there? Union-find over the occupied points with the same 12 neighbours.
- What if only real overlap counts, not touching? The limit becomes 1 on both axes, and the block 3 x 3.
