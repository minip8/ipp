Below, `n` is the shorter side of the field and `cells` is rows times columns.

**Approaches**
- Add up every diamond square by square: O(cells * n^3). There are about 570,000 diamonds in a 150 by 150 field, most of them with hundreds or thousands of squares.
- Row prefix sums: a diamond of radius `k` is `2k + 1` row pieces, each found in O(1). O(cells * n^2). Fine in C++ at this size, too slow in Python. A good first answer.
- Expected: keep the centre and grow the radius. Going from `k - 1` to `k` adds only the outline of the new diamond, which is four diagonal pieces. With prefix sums along both diagonal directions each piece is O(1), so every diamond is O(1). O(cells * n) time, O(cells) space.

**The four pieces**
For centre `(r, c)` and radius `k >= 1`, let every side own the corner it starts from, going clockwise: top to right, right to bottom, bottom to left, left to top. Each side then has exactly `k` squares and no corner is counted twice. The outline has `4k` squares; checking that on a small drawing finds most mistakes.

**Common wrong turns**
- Stopping as soon as a larger diamond is worse. Values can be negative, so a bad ring may be followed by a very good one.
- Starting the best total at 0. If every number is negative the answer is the least bad single square.
- Counting the corners twice, or leaving them out.
- Letting the diamond stick out of the field. The largest radius is the distance from the centre to the nearest edge: `min(r, c, rows - 1 - r, columns - 1 - c)`.
- Adding only the outline (a well-known problem asks for that). Here the inside counts too.

**Hint ladder**
1. How many diamonds are there? So how much work can each one take?
2. You know the total for radius `k - 1`. Which squares are new for radius `k`?
3. Those squares lie on straight lines. What gives you the sum along a line quickly?

**Follow-ups**
- Return the centre and radius too. (Agree on ties first.)
- The three largest different totals. (Keep a small sorted set of totals.)
- The diamond may stick out, and squares outside count as 0. (Pad the field with zeros, or cut the diagonal pieces at the edges. Radii then go up to about rows + columns.)
- Squares change and the best is asked for again. (One change touches many diamonds; talk about how often each happens.)
