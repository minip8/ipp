**Approaches**
- Try both ways of hanging each frame: a longest path over `2n` states, O(n^2). Right, but too slow.
- Expected: turn every frame so that the shorter side is the width, and forget about turning. Sort by width ascending and, for equal widths, by height descending. The answer is the longest strictly increasing subsequence of the heights, found with binary search. O(n log n).

**Why turning everything the same way is safe** (ask for this, it is the point of the question)
- Let frame `A` with sides `a1 <= a2` fit inside `B` with sides `b1 <= b2` in some way of hanging them. Then each side of `A` is smaller than a different side of `B`.
- If `a1 < b1` and `a2 < b2`, the normalised frames fit directly.
- If `a1 < b2` and `a2 < b1`, then `a1 <= a2 < b1` and `a2 < b1 <= b2`, so they fit as well.
- So two frames fit in some way exactly if their normalised versions fit, and this holds for every neighbouring pair of a nest at once.

**Common wrong turns**
- Adding both `[a, b]` and `[b, a]` to the list and running the known algorithm. It happens to give the right length, because a frame never fits inside its own turned copy, but the candidate should be able to say so. It also doubles the work.
- Turning a frame only when it does not fit the previous one: a greedy choice without a reason.
- Equal widths sorted by height ascending: frames of the same width then end up inside each other.
- `bisect_right` or `upper_bound`, which allows equal heights.
- Sorting by area and taking frames greedily.

**Hint ladder**
1. Suppose no frame may be turned. How would you solve it with one side only, and then with two?
2. Two frames fit with one of them turned. What does that say about their shorter sides, and their longer sides?
3. After sorting by width, how do you stop two frames of equal width from both being picked?

**Follow-ups**
- Return the frames of one longest nest, with the way each one hangs.
- Boxes with three sides that can be turned in any direction. Does sorting the sides still work? Does the O(n log n) method?
- Equal sides are allowed to fit. What changes in the sort and in the search?
- Use all frames in as few separate nests as possible.
