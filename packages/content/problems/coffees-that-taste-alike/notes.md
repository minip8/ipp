**What this is testing**
Whether the candidate can write down a well-known method (k-means, or Lloyd's algorithm) without a library, and asks about the cases that descriptions leave out: starting centres, ties, groups without members, when to stop.

**Approaches**
- Expected: the rounds as described. One round costs coffees * groups * scores, here at most 12,000 multiplications.
- Exact comparison: keep each centre as sums `S` and a count `n`. The squared distance to `x` is the sum of `(n*x - S)^2`, divided by `n^2`. Compare two of them by cross-multiplying with the other `n^2`. All values stay below about `3.3 * 10^16`. Python's `Fraction` is right too, but slow.
- With floating-point centres everything works except some ties. Three hidden tests have such a tie.

**Common wrong turns**
- Moving a centre while the coffees of the same round are still being assigned.
- Dividing by zero for a group without coffees, or moving its centre to the origin.
- Comparing centres for the end of the loop. With floats they can keep changing in the last digits. The groups are the safe thing to compare.
- Whole-number division in the average.
- Taking square roots: not needed, and one more rounding.

**Hint ladder**
1. What must you remember between two rounds?
2. A group of three coffees has its centre at a third. How can you store that point without an error?
3. You want to compare `a / 9` with `b / 49`. Do you have to divide?

**Follow-ups**
- Why does it always stop? With each coffee in the group of its nearest centre and each centre at the average, the sum of squared distances never grows. Where it stays the same, coffees only move to smaller group numbers. There are finitely many ways to group, so none comes back.
- Is the result the best grouping? No, it depends on the start. Try several, or choose starting centres far apart: k-means++ picks each next one with a probability in proportion to the squared distance to the nearest centre so far.
- One score goes from 0 to 1000 and another from 0 to 5. What happens, and what do you do first?
- How do you choose the number of groups?
- Zones for deliveries: points on a map, a limit on the size of a zone, and travel time in place of a straight line. What breaks?
- Ten million points: what can be done in parallel, and what does each machine send back?
