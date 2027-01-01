**Approaches**
- Scan each stage, keeping the highest post so far and the best drop: O(length) per stage, right but too slow when many stages are long. Ask for this first; it is the one-stage version of the problem.
- Expected: a segment tree. Each node keeps `(highest, lowest, descent)` of its range. Two neighbouring ranges join as `descent = max(left.descent, right.descent, left.highest - right.lowest)`. O(n) to build, O(log n) per stage.
- Also good: a disjoint sparse table. For every level, store the join from each block's middle outwards; a stage is then one join. O(n log n) memory, O(1) per stage.

**Why it works**
The best pair `i <= j` lies in the left part, in the right part, or has `i` on the left and `j` on the right. In the last case every left post comes before every right post, so the highest left and the lowest right post are allowed together.

**Common wrong turns**
- Highest minus lowest of the stage: the lowest post may come first.
- Joining in the wrong order. The join is not symmetric, so a bottom-up tree needs one result for the left side and one for the right side.
- An ordinary sparse table with two overlapping blocks. It works for a maximum but not here: for `[5, 1, 5, 9, 9]` the blocks 0 to 3 and 1 to 4 give 9 - 1 = 8, although the 9 comes after the 1. The answer is 4.
- Precomputing the descent from the start of the trail and subtracting: a maximum cannot be undone like a sum.
- An "empty" node that contributes a drop. Its highest must be very low and its lowest very high.

**Hint ladder**
1. How do you answer one stage in a single pass?
2. Cut a stage into two halves. Where can the best pair be?
3. What must you know about each half to join them, and can you prepare it for many ranges in advance?

**Follow-ups**
- Heights get corrected between questions. (Segment tree: update one leaf and its ancestors, O(log n). The sparse table would need rebuilding.)
- Return the two posts as well. (Keep the positions of the highest, the lowest and the best pair in each node.)
- All stages have the same length. (Slide a window kept as two stacks of joined nodes: O(1) amortised per step, because the join is associative.)
- The largest climb instead. (Mirror the join: `right.highest - left.lowest`.)
