**Approaches**
- Raise the common weight gram by gram until both bags can reach it: right, but the bags can differ by 10^11 grams.
- Expected: the least a bag can weigh is its sum plus its number of empty pockets, one gram for each. No common weight is below the larger of the two minimums. The bag with the larger minimum reaches it with pebbles of one gram. The other bag reaches it too if it has an empty pocket, because one pebble can take up the whole difference. O(n + m) time, O(1) space.

**When is it impossible?**
- Only if the bag with the smaller minimum has no empty pocket: its weight is fixed, and the other bag cannot get down to it.
- If the minimums are equal, the answer is that number, with or without empty pockets.

**Common wrong turns**
- Returning -1 whenever one bag has no empty pocket. The other bag may still come up to its weight.
- Comparing the sums before adding the one-gram pebbles: `[5]` and `[5, 0]` have equal sums and cannot be made equal.
- Returning the weight of both bags together.
- 32-bit overflow: a bag can weigh 10^11 grams.

**Hint ladder**
1. What is the least the left bag alone can weigh?
2. Which weights above that can it reach, if it has an empty pocket? And if it has none?
3. Now look at the two bags together. Which one decides?

**Follow-ups**
- More than two bags. The target is the largest minimum, and every bag without an empty pocket must weigh exactly that.
- Pebbles weigh at most `w` grams. Each bag then reaches every weight from its minimum to its sum plus `w` times its empty pockets; the answer is the largest minimum if no bag's maximum is below it.
- Return the pebbles as well: one gram everywhere, and the difference on top of one pebble of the lighter bag.
- Empty pockets may stay empty. Then the sums decide, and only the lighter bag needs a pebble.
