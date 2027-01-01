**Approaches**
- Forward search from `(a, b)`: two choices at every press, so exponential without a visited set, and far too many pairs with one.
- Backwards, one press at a time: both numbers are positive, so after a left press the left number is the larger one, and after a right press the right one is. The last press is therefore known, and undoing it means subtracting the smaller number from the larger. Right, but from `(10^9, 1)` it takes 10^9 steps.
- Expected: undo many equal presses at once with a remainder, as in Euclid's algorithm. O(log max(x, y)).

**The end of the walk**
While `x > a` and `y > b`, replace the larger number by its remainder modulo the smaller. Numbers only shrink on the way back, so once one of them is at or below its start value there are three cases:
- `x == a` and `y >= b`: `x` may not change any more, so only right presses are left to undo. The answer is whether `(y - b) % a == 0`.
- `y == b` and `x >= a`: the same with `(x - a) % b == 0`.
- Otherwise the answer is no.

If `x == y`, no press can have led here, because each press leaves two different numbers. The loop handles it: the remainder is 0, which is below any start value.

**Common wrong turns**
- Taking remainders until one number is 0 and comparing on the way. The start can lie in the middle of a run of equal presses, and the remainder jumps over it: `(1, 4)` to `(1, 10)`.
- Testing only whether the greatest common divisors agree. They must, but `(3, 5)` and `(5, 3)` have the same one and neither leads to the other.
- In the last step, testing the remainder but not that `y >= b`: `(2, 9)` does not lead to `(2, 5)`, although the difference is a multiple of 2.

**Hint ladder**
1. You see `(7, 12)`. Which button was pressed last?
2. Undo presses from `(1000000, 3)`. What do you notice?
3. Many equal undo steps in a row are one arithmetic operation. When could it jump past the start?
4. Once the left number equals `a`, which presses are still possible?

**Follow-ups**
- Return the number of presses, or -1. The path back is forced, so there is only one answer: add up the quotients, and `(y - b) / a` in the last step.
- Return the presses. Give them as runs, such as "left 5 times", because there can be 10^9 of them.
- Which pairs can be reached from `(1, 1)`? Exactly those with greatest common divisor 1, each in one way. This is the Calkin-Wilf tree of fractions.
- Allow 0 as a start value. From `(0, q)` the right button changes nothing, so the last press is no longer always known; treat zeros separately.
- Many targets for one start? Each takes O(log) on its own, so no preparation is needed.
