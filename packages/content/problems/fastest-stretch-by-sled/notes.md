**Approaches**
- Try every boundary as a start and walk forward until `stretch` metres are covered, then the same backwards from every boundary as an end: right, but O(n^2).
- Expected: the same two sets of candidates with two pointers. The start moves forward, so the interval in which the stretch ends never moves back. Run it once on the list and once on the reversed list. O(n).
- Binary search on prefix sums in place of the second pointer is fine too, O(n log n).

**Why one end is on a boundary**
Slide the stretch forward while both ends stay inside their intervals. Both ends move at constant speeds, so the time it takes changes linearly, and sliding one way or the other never makes it worse. Slide that way until an end meets a boundary. It can be either end, so both passes are needed.

**The arithmetic**
Starting at a boundary, let `k` be the number of whole intervals, `rest` the metres still missing after them and `d` the metres of the interval where the stretch ends. It takes `k + rest / d` intervals, which is `(k * d + rest) / d`. Compare two of these by cross-multiplying, and only turn the best into a speed: `stretch * d / (10 * (k * d + rest))`, divided by the gcd.

**Common wrong turns**
- Starting at boundaries only. In the example that gives 80 metres in 15 seconds.
- Using whole intervals only, or taking the fastest window with at least `stretch` metres.
- Comparing as `double` and then looking for the fraction. Keep the whole numbers from the start.
- Cross-multiplying in 32 bits: the products reach about 2.5 * 10^10.
- Dividing by zero in an interval where the sled stood still. If the end is the first moment at which the distance is reached, it is never in such an interval.

**Hint ladder**
1. Draw distance against time. What does the curve look like?
2. Take a stretch with both ends in the middle of an interval. What happens to its time when you slide it a little?
3. Fix the start on a boundary. When the start moves to the next one, where can the end go?
4. What is missing if you only fix starts, and can you reuse your code for it?

**Follow-ups**
- At least `stretch` metres instead of exactly. (Parts of twice the length or more never need a look: such a part splits into two that are both long enough, and one of them is at least as fast. Finding the best in O(n) is clearly harder.)
- The greatest distance in exactly `t` seconds. (The same argument with time and distance swapped.)
- The intervals arrive live and the best so far is wanted after each. (Keep only the intervals that reach back `stretch` metres. Each new one adds one end on a boundary, and the starts whose stretch ends inside it.)
- Intervals of different lengths. (Keep prefix sums of time as well.)
