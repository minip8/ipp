**Approaches**
- Measure both sides again at every chamber: right, but O(n * height). With 10^5 chambers and a depth of 2000 that is up to about 2 * 10^8 steps.
- Expected: one depth-first walk, O(n). The depth is passed down; the height and the even flag come back up. Append the row on the way in, which fixes the order, and fill in its flag on the way out.
- Without recursion: collect the chambers in the required order with a stack, then go through that list backwards. Everything below a chamber comes after it in the list, so its two sides are already done.

**Common wrong turns**
- Appending the row only when the walk returns gives the children-first order.
- Comparing only the two reaches and forgetting that both chambers below must be even (sample 2).
- Stopping the walk at the first chamber that is not even, as in the usual yes-or-no version of this question. Every chamber still needs its own row. (Returning `-1` in place of the height for "not even" does work, because every chamber above is then not even either. Ask the candidate to explain that.)
- Pushing the left side first when using a stack, so that the right side comes out first.
- Recursion 2000 deep: fine in C++, but Python's default limit is 1000. The judge raises it; ask what the candidate would do in production.

**Hint ladder**
1. What does a chamber need to know from above, and what from below?
2. What should one call return so that nobody has to measure the same side twice?
3. When is a chamber's place in the answer known, and when is its flag known?

**Follow-ups**
- The cave is a million chambers deep: use an explicit stack.
- One new chamber is added at the end of a passage. Which rows can change? Only the flags on the way up to the entrance, and you can stop at the first chamber whose height and flag both stay the same.
- Return the largest even part of the cave.
- Chambers can have any number of passages down: compare the largest and the smallest reach.
