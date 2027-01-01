**What this tests**
A short task that is mostly edge cases. Listen for the questions: is the table sorted, can a number occur twice, what happens outside the range, what if there is only one point, how is the result rounded?

**Expected solution**
Add up sum and count per dial number, average, and sort once. For each reading, binary search for the neighbouring points. O((n + q) log n). The cases outside need no formula of their own: limit the index of the left point to `0 .. n - 2` and use the same line formula. With `extend = false`, limit the reading to the range of the points before the search.

With `(x0, y0)` and `(x1, y1)` the answer is `y0 + floor((y1 - y0) * (x - x0) / (x1 - x0))`. `y0` is whole, so it can stay outside the rounding.

**Common wrong turns**
- Walking over all points for every reading: O(n * q).
- Dividing by zero, because equal dial numbers were not merged or because there is only one point.
- Averaging equal numbers pair by pair: the average of 0, 0 and 9 is 3, not 4.
- Rounding towards zero. In C++, `/` does that for a negative slope or a reading to the left of the first point, and the same goes for the average of negative temperatures.
- Floating point: `(x - x0) / (x1 - x0) * (y1 - y0)` can end up just below a whole number, and rounding down then loses 1. Multiply whole numbers first, then divide.
- 32-bit overflow. The product reaches about 4 * 10^15, also as a result when two neighbouring points are 1 apart.
- Using the first and the last point of the whole table, instead of the two outermost ones, for the line outside.

**Hint ladder**
1. What would you do with the points once, before the first reading?
2. Which two points matter for one reading, and how do you find them quickly?
3. Which two points matter for a reading above all points? Can the same code handle that?

**Follow-ups**
- The readings come from a control loop and change slowly. Keep the last segment and look there and next to it first; fall back to the binary search.
- All readings are known and sorted: walk through points and readings together, O(n + q).
- New points arrive between readings: an ordered map with sum and count per number. Insertion and lookup are both O(log n).
- The controller has no floating-point unit. Store a slope per segment as a whole number scaled by a power of two. The error grows with the distance from the left point, so decide how many bits are needed for the longest segment.
- Fill the gaps in a time series: the same code, with the known values as points and the missing times as readings, and usually without extending at the ends.
- Is it wise to continue the line far outside? A small measuring error in the two outermost points becomes large. Holding the end value, or reporting that the reading is out of range, is often safer.
