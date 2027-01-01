**Before coding**

Candidates in the real interview got a vague description and had to ask. Good questions: which side is tried first, what happens at the two ends, does a drip cross flat ground, where does it stop on a flat stretch, and does a drip split.

**Approaches**
- Expected: simulate each drip. Walk from the tap in one direction while the next level is not higher, and remember the place where the level last got strictly lower. If that is not the tap, rest there. Otherwise do the same in the other direction. O(drips * n) time, O(1) extra space.
- One helper with a direction of -1 or +1 avoids writing the walk twice.

**Why it works**
- Levels never rise along the walk, so the last place where the level dropped is the lowest one reachable, and the nearest of the equally low ones.

**Common wrong turns**
- Stopping at the first place that is not strictly lower. In the example, drip 4 has to cross place 3, which is level with the tap, to reach place 4.
- Walking to the end of the flat stretch and resting there: that is the farthest of the lowest places, not the nearest.
- Looking for the lowest place on the whole left side, including places behind a higher one.
- Comparing the two sides and taking the lower. Left wins whenever it leads lower at all.
- Comparing with the height of the block instead of its level, which ignores the earlier drips.

**Hint ladder**
1. Follow a single drip by hand. When does it stop moving left?
2. While walking, what must you remember to know where it rests?
3. What is different on the right side? Can one function do both?

**Follow-ups**
- Print a picture of the result. (One row per height from the highest level down to 1: a block where the block's height reaches the row, water where only the level does, otherwise a space. Keep the original heights.)
- There are no walls, and a drip that reaches an end runs off. (Place a column lower than everything at each end and throw away what lands there.)
- Several taps, each with its own number of drips. (Does the order of the drips matter? Yes: try to find a small example.)
- There are 10^9 drips. (Do not move them one by one: work out which hollow fills next and how many drips it takes, and add them together.)
