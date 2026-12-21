**Approaches**
- Brute force: OR every subarray, O(n²) values into a set. Too slow at n = 5·10^4 (about 1.25·10^9 subarrays).
- Expected: keep the set `cur` of ORs of subarrays **ending** at the current index. For the next element x, the new set is `{x} ∪ {v | x for v in cur}`. Add each new set into a global set. The key fact: ORs of subarrays ending at one index form a chain under bit inclusion (extending a subarray leftwards only adds bits), so `cur` has at most ~30 values (one per bit, plus the element itself). O(n · 30) time.

**Common wrong turns**
- Not seeing why `cur` stays small, and worrying the approach is O(n²).
- Rebuilding `cur` from all previous sets instead of only the last one.
- Using a list for `cur` without deduplicating: it grows linearly.
- Counting subarrays with distinct ORs instead of distinct OR values.

**Hint ladder**
1. Fix the right end of a subarray and move the left end leftwards. How can the OR change?
2. How many distinct values can the ORs of subarrays ending at one index take?
3. Can you get those values for index i + 1 from the values for index i?

**Follow-ups**
- The same with AND (the values only lose bits) or with GCD (each value divides the next: also O(log) distinct values).
- Count the subarrays whose OR equals k, or is at least k.
- The OR of every increasing subsequence instead of every subarray (much harder: the set of reachable ORs needs a DP over values).
