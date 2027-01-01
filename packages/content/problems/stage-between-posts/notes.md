**Approaches**
- Look at every post for every question: O(n^2) in total, too slow for 10^5 steps.
- Expected: keep the posts in order. Find the first post at or after `x - r`; the stage fits if there is none or if it is beyond `x + r`. With a balanced tree (`std::set`, `lower_bound`) every step is O(log n).
- Python has no ordered set in its standard library. A sorted list with `bisect` is fine here: the search is O(log n), and an insertion moves up to 10^5 list entries in one fast memory copy. Ask what that costs in theory (O(n) per insertion).
- All steps are known in advance, so a Fenwick tree over the sorted positions of all posts also works: count the posts in the range.

**Common wrong turns**
- Testing only the post nearest to `x` on one side.
- `upper_bound` in place of `lower_bound`: misses a post exactly on the left edge.
- Reading the element at the end iterator when every post is to the left of the stage.
- Sorting the whole list again after every post.
- Treating a question as if it built the stage.

**Hint ladder**
1. Of all the posts, which ones could settle the question on their own?
2. Take the first post at or after the left end of the stage. What does it tell you?
3. Which structure gives you that post quickly while posts keep being added?

**Follow-ups**
- Posts can also be taken down: the set handles it, as long as two posts at one position count as one.
- A stage that fits is really built and blocks later ones. Keep the built stages as disjoint ranges in an ordered map and check the neighbours on both sides.
- For a given `x`, return the largest `r` that fits: the distance to the nearest post on either side, minus one.
- Return the nearest position to `x` where a stage with reach `r` would fit: walk outwards over the gaps between posts. To do it faster, keep the gap lengths in a segment tree.
