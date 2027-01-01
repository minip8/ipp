**Approaches**
- Every line up or down: 2^n.
- DP over lines and number of lines rounded up: O(n^2), right but more than needed.
- Expected: round everything down. The shortfall `up = total - sum of floors` is how many lines must go up, whichever they are. It must lie between 0 and the number of lines that are not whole. Rounding up a line with `f` cents over the dollar changes its error from `f` to `100 - f`, so take the `up` lines with the largest `f`, earlier lines first among equals. O(n log n) with a sort, O(n) with 100 buckets or a quickselect.

**Common wrong turns**
- Rounding each line to the nearest dollar and then repairing the sum. It can work, but needs care in both directions; starting from the floors leaves only one.
- Counting whole lines as candidates for rounding up. 5.00 cannot become 6, so the upper limit is the number of lines with cents left over, not `n`.
- An unstable sort, or sorting pairs in descending order, which puts later lines first among equal fractions.
- Floating-point prices: `4.35 * 100` is not 435. Ask for, or convert to, whole cents at once.
- Returning the lines in sorted order.

**Hint ladder**
1. What is the smallest sum you can reach? What does rounding one more line up do to it?
2. So how many lines must be rounded up?
3. By how much does the error change when a line with `f` cents over goes up instead of down?

**Follow-ups**
- The target is the original sum rounded to the nearest dollar. Can that be impossible? (No: it lies between the sum of floors and the sum of ceilings.)
- Do it in linear time.
- Prices arrive as strings such as `"12.40"`. Parse them without floats.
- Some lines are refunds, with negative amounts. What does the language's integer division do to them?
- Minimise the largest single error instead of the sum. (The same choice works.)
