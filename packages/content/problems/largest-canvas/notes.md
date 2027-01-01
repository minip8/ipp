**Approaches**
- Every set of four rings: O(n^4).
- Three rings and a lookup of the fourth: for each corner `a` and each pair `b`, `c` with a right angle at `a`, look up `b + c - a`. O(n^3), about 6 * 10^7 corners and pairs at 500.
- Expected: a four-sided figure is a rectangle exactly when its diagonals have the same middle and the same length. Group all pairs of rings by `(x1 + x2, y1 + y2, squared length)`. Any two pairs in one group are the diagonals of a rectangle. With a corner `a` from one pair and `b`, `c` from the other, the area is the size of the cross product of `b - a` and `c - a`. O(n^2) pairs, plus the work inside the groups.

**Why the area is a whole number**
- The cross product of two vectors with whole-number coordinates is whole, and the sides meet at a right angle, so it is the area. No square roots are needed.

**How large can the groups be**
- In one group no two pairs share a ring, so a group has at most `n / 2` pairs. All its rings lie on one circle, and a circle passes through few whole-number points unless it is chosen for that. So the work inside the groups is small in practice. Within a group the largest area belongs to the two diagonals closest to a right angle, which sorting by angle finds faster.

**Common wrong turns**
- Only looking for sides parallel to the axes.
- Halving the sum of the coordinates with whole-number division: different middles fall together. Keep the sum.
- Grouping by the middle only. That gives parallelograms.
- Floating-point lengths or angles as keys of a map.
- 32-bit overflow. A squared length reaches 8 * 10^12 and the area 4 * 10^12.
- Stopping at the first rectangle, or taking the pair with the longest diagonal: a long thin one can be smaller than a shorter, wider one.

**Hint ladder**
1. How would you check that four given points form a rectangle, without angles?
2. What do the two diagonals of a rectangle have in common?
3. Can you sort all pairs of rings so that matching diagonals end up together?
4. How do you get the area without a square root?

**Follow-ups**
- The smallest canvas instead. (Same groups, take the minimum.)
- Count the canvases. (A group of `k` pairs gives `k * (k - 1) / 2`.)
- Only squares. (The diagonals must also be at right angles to each other; or build the other two corners from each pair directly, in O(n^2).)
- The rings are not at whole-number positions. What breaks? (Equal keys: compare with a tolerance, or scale to whole numbers if the precision is known.)
- No other ring may lie under the canvas. (Check the rings against each candidate, trying the largest area first.)
