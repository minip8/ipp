**Approaches**
- Every set of four pins: O(n^4).
- Three pins and a lookup of the fourth: O(n^3), too slow at 1000.
- Expected: two pins fix a square once you say which part of it they are. Put all pins in a hash set. For every ordered pair `(a, b)` taken as a side, turn `b - a = (dx, dy)` by 90 degrees to `(-dy, dx)` and look up `a` and `b` moved by that. Every square is found four times, once per side. O(n^2).
- Same idea with the pair as a diagonal: the other corners are the middle plus and minus the turned half diagonal. Every square is found twice. Check that they are whole numbers, or double all coordinates first.

**Common wrong turns**
- Dividing by the wrong number. For unordered pairs as sides, looking on both sides also finds each square four times; for ordered pairs, looking on both sides finds it eight times.
- Looking only for squares parallel to the axes.
- Halving an odd number and rounding, which finds pins that do not form a square.
- Using floating-point angles or lengths.
- A hash of `(x, y)` such as `x * 1000 + y`, which mixes up different pins, or one that breaks for negative `y`.

**Hint ladder**
1. How many corners must you know before the rest of the square is fixed?
2. You have one side as a vector. What is the vector of the next side?
3. How often does your loop find the same square?

**Follow-ups**
- Count rectangles at any rotation. (Two pairs of pins with the same middle and the same length are the diagonals of one: group pairs by both, and a group of `k` gives `k * (k - 1) / 2`.)
- Pins are added one at a time. Report the number of new squares after each.
- The same pin can be given several times, and squares count with multiplicity.
- Return the largest square instead. Does the order in which you try pairs help?
