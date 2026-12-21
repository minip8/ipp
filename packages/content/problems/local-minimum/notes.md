**Approaches**
- Linear scan: O(n) probes. Correct, but over budget for any sizeable n. Walking downhill from one end is the same thing in the worst case (a decreasing array).
- Expected: binary search on the slope. Keep a range `[lo, hi]` that is guaranteed to contain a local minimum (initially the whole array). Probe `mid` and `mid + 1`: if `nums[mid] < nums[mid + 1]`, a local minimum exists in `[lo, mid]` (walk left from mid while values decrease: you must stop somewhere, and the left end of the range is either index 0 or was entered by a descent); otherwise in `[mid + 1, hi]`. Two probes per halving: about 2·log₂ n, inside the budget.
- Invariant to make the candidate state: "the boundary of the range is lower than its outside neighbour" (true at the array ends by definition). That is what makes "there is a local minimum inside" hold after each step.

**Common wrong turns**
- Probing `mid - 1`, `mid` and `mid + 1` every step and then checking all three: fine at 3 per step, but a careless loop that re-probes can exceed the budget; caching is not needed if the loop is tight.
- Infinite loop when `hi = lo + 1` and `mid` is computed as `(lo + hi) / 2` with an update `lo = mid`.
- Reading `at(n)` or `at(-1)` at the ends.
- Assuming a local minimum is the global minimum (a different, O(n) problem).

**Hint ladder**
1. If you look at two adjacent elements, what does the slope between them tell you?
2. If `nums[m] < nums[m + 1]`, why must there be a local minimum somewhere at or left of `m`?
3. Keep halving a range you know contains a local minimum. What do you probe each time?

**Follow-ups**
- The same in a 2D grid (see "Local Minimum in a Grid"): why does binary search on rows alone fail, and what fixes it?
- Duplicates allowed: does the argument survive with "at most its neighbours" (≤)? (Not in O(log n): a flat array with one dip hides it.)
- Peak instead of minimum, or a circular array.
