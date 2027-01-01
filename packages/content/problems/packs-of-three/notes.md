**Approaches**
- Try every pair on the tray with the new pear: O(n^2) per call.
- Keep the tray sorted and scan all neighbouring threes: O(n) per call.
- Expected: before each call no three pears fit, so any pack must contain the new pear. In sorted order the best pack is three neighbours, so only the two pears below the new one and the two above it matter. Check the three windows from the lightest up. O(log n) per call with a balanced tree (`multiset`).

**Why neighbours are enough**
If `a <= b <= c` fit, then so do `a` and the two pears right after it in sorted order, and that pack is no heavier in any place. So the first window that fits is the pack the rule asks for.

**Common wrong turns**
- Looking only at one neighbour on each side: the new pear can be the lightest or the heaviest of the pack.
- Checking neighbours by their distance to the new pear: two pears can each be within `d` of it and still be `2d` apart.
- A set that drops equal weights, or `erase(value)` on a `multiset`, which removes every copy.
- Stepping past either end of the tree.
- In Python, a sorted list with `bisect` has O(n) insertion, but it is a fast memory move and fine here. Ask what it costs and what would replace it.

**Hint ladder**
1. What do you know about the tray just before a pear arrives?
2. Which pears could be in a pack with the new one?
3. If the tray is sorted, how far from the new pear do you have to look?

**Follow-ups**
- Weights are real numbers. What changes in the comparison with `d`?
- Packs of `k`: windows of `k` neighbours, so `k - 1` on each side.
- How many pears can wait on the tray if weights lie between 0 and `W`? About `2 * (W / d + 1)`, since no stretch of length `d` holds three. That also allows buckets of width `d` in a hash map, with O(1) expected per call.
- All the weights are known up front, in three sorted arrays: count the choices of one from each array that lie within `d`. Fix which array holds the smallest and slide a window over the other two; break ties by array so that no choice is counted twice.
