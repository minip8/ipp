**Approaches**
- Try every set of headings to remove: exponential, fine for a dozen.
- Tree DP: fewest removals so that the subtree of `v` has at most `j` levels, for each `j <= k`. Right, but O(n * k).
- Expected: give every heading a height, 1 for one with nothing under it, else one more than its tallest child. The answer is the number of headings with height above `k`. O(n).

**Why it works**
- It is enough: heights strictly grow on the way up, so after removing all heights above `k` any path downwards has at most `k` headings left.
- It is needed: link every heading to one of its tallest children. This splits the headings into chains, and a chain that starts at height `L` runs through heights `L, L-1, ..., 1`. All of a chain lies on one path down from the top, so at most `k` of its headings can stay and, if `L > k`, at least `L - k` must go. That is exactly how many of them have a height above `k`. The chains share no heading, so the bounds add up.

**Common wrong turns**
- Removing every heading at a level above `k`. With `k = 1` and one heading that has five headings under it, that removes five instead of one.
- Removing whole levels from the top until the deepest path fits. Short branches lose headings for nothing: `k = 1`, a chain of three and ten single headings beside it needs 2 removals, not 12.
- Counting item `0`: it has no level and is never removed.
- Recursion. The tree can be a single chain of 10^5; use an explicit order, such as peeling off headings with nothing left under them.
- Assuming `parent[i] < i` and looping from the last item down.
- Walking up from every heading to update heights: O(n * depth).

**Hint ladder**
1. With `k = 1`, which headings would you keep?
2. Does it help more to remove a heading near the top or near the bottom of a path?
3. Describe the kept headings by their distance to the bottom, not to the top.

**Follow-ups**
- Return the headings to remove. Those with height above `k` are one best set; there can be others.
- Answer many values of `k`. Count headings per height once, then take suffix sums.
- At most `m` removals: how few levels can you reach? The smallest `k` with at most `m` headings of height above `k`, from the same counts.
- Each heading has its own cost of removal. The count by height no longer works; use the DP: `f(v, j) = min(cost(v) + sum f(child, j), sum f(child, j - 1))`, where the second choice needs `j >= 1`.
