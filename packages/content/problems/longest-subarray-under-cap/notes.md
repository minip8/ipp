**Approaches**
- Brute force: every subarray with running sums, O(n²). Too slow at 10^5.
- Sliding window (two pointers) is the answer **only for non-negative** elements; with negatives, shrinking from the left does not monotonically lower the sum, and the window gives wrong answers. Expect many candidates to reach for it: ask them to test it on a negative example.
- Expected, O(n log n): prefix sums `P[0] = 0`, `P[j] = nums[0] + ... + nums[j-1]`. A subarray `(i, j]` fits when `P[i] >= P[j] - k`. For each j, the best i is the **smallest** index i < j with `P[i] >= P[j] - k`. Keep the running maximum `M[i] = max(P[0..i])`, which is non-decreasing, so binary-search the first i with `M[i] >= P[j] - k`; at that i, `P[i] = M[i]` (the running maximum just increased there), so it is a valid start.
- O(n) alternative: suffix minima of P from the right plus two pointers, or a monotonic stack of prefix maxima scanned with j from the right.

**Common wrong turns**
- Two pointers with negative numbers (see above).
- 32-bit overflow of prefix sums (|sum| up to 10^14), and of `P[j] - k`.
- Binary-searching P itself (not sorted).
- Returning -1 instead of 0 when nothing fits, or allowing an empty subarray.

**Hint ladder**
1. Write the sum of a subarray with prefix sums. What inequality must its two prefix sums satisfy?
2. For a fixed right end j, which left end gives the longest valid subarray?
3. Among the prefix sums before j, only those larger than every earlier prefix sum can ever be the best start. What order are they in?

**Follow-ups**
- Shortest subarray with sum at least k (LeetCode 862, monotonic deque).
- Count subarrays with sum at most k (merge sort or a Fenwick tree over compressed prefix sums).
- Non-negative elements only: O(n) two pointers, O(1) space.
