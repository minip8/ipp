**Approaches**
- Brute force over all triplets: O(n³). Fixing j and taking the best i and k by scanning: O(n²). Both too slow at 10^5.
- Prefix / suffix: for each j, the best i is the maximum of `nums[0..j)` and (since `nums[k] > 0`) the best k is the maximum of `nums(j..n)`. Precompute prefix maxima and suffix maxima: O(n) time and space.
- Expected (O(1) space, one pass): fix k instead and sweep left to right keeping `maxI` (the largest element so far) and `maxDiff` (the largest `nums[i] - nums[j]` with i < j so far). At each element, first use it as k (`best = max(best, maxDiff · x)`), then as j (`maxDiff = max(maxDiff, maxI - x)`), then as i (`maxI = max(maxI, x)`). The order of the three updates is what keeps i < j < k.

**Common wrong turns**
- Overflow: `(10^6 - 1) · 10^6` is about 10^12, past 32 bits.
- Updating `maxI` before using the element as j (allows i = j) or `maxDiff` before using it as k (allows j = k).
- Returning a negative value instead of 0.
- Assuming the best i is the global maximum (it must come before j).

**Hint ladder**
1. If you fix the middle index j, what are the best choices for i and for k?
2. Can you know "largest element to my left" and "largest element to my right" for every index in O(n) total?
3. One pass: what two running values let you finish the triplet when you reach k?

**Follow-ups**
- `nums[k]` may be negative: then the best k for a fixed j may be the minimum on the right with a negative difference; track both max and min.
- Return the indices.
- Longer patterns, e.g. `(a - b) · (c - d)` over i < j < k < l.
