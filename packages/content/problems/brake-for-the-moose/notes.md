A warm-up with one line of code. Use it to see whether the candidate derives the formula, asks about ties and thinks about number types.

**Approach**
Braking from speed `v` with deceleration `a` takes `v / a` seconds at an average speed of `v / 2`, so the stopping distance is `v^2 / (2a)`. Multiply instead of dividing: brake if `v * v >= 2 * a * d`. Since `a >= 1`, multiplying both sides by `2a` keeps the direction of the comparison. O(1).

**Number types**
- `v * v` reaches 10^18 and `2 * a * d` reaches 2 * 10^18. Both fit in a signed 64-bit integer, neither in 32 bits. In C++ the multiplication itself must be done in 64 bits: `long long x = v * v` with `int v` has already overflowed.
- A `double` holds every integer only up to 2^53, about 9 * 10^15. For `v = 318281039`, `a = d = 225058681` the left side is smaller than the right by exactly 1, but both round to the same `double`, which turns `false` into `true`.
- The integer division `v * v / (2 * a) >= d` happens to be right, because `d` is a whole number: rounding down cannot move a value past it. Ask the candidate to justify it. `v / (2 * a) * v` is wrong.

**Common wrong turns**
- Forgetting the 2, or comparing the braking time with something.
- `>` instead of `>=`.
- Returning `false` early for `speed = 0`: at distance 0 the two distances are equal, and the statement asks for `true`.

**Hint ladder**
1. How long does it take to stop? What is the average speed during that time?
2. Write down the comparison with a fraction. Can you get rid of the fraction?
3. How large can each side get?

**Follow-ups**
- A reaction time of `r` whole seconds before the brakes bite. (The train first covers `v * r`, so brake if `2 * a * v * r + v * v >= 2 * a * d`. With `r` up to 10 and the same bounds, the left side can reach about 2 * 10^19 and no longer fits in 64 bits: use `__int128` or tighter bounds.)
- The moose trots away along the track at a constant speed `u`. (Only the difference matters. If `u >= v` the gap never shrinks, so the train has to brake only if the distance is already 0. Otherwise use `v - u` in place of `v`.)
- Distance and speed come from sensors with an error of up to a known amount. (Use the largest possible speed, the smallest possible distance and the smallest deceleration you can count on.)
- The check runs only every 100 ms. (Waiting means another 100 ms at the present speed. Ask whether it would still be in time at the next check.)
