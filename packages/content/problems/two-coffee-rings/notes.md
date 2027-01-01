**Approach**
Let `d` be the distance of the centres. Everything follows from comparing `d` with `r1 + r2` and `|r1 - r2|`, and since none of these is negative, the squares can be compared instead. That keeps the whole computation in integers.
1. `d² == 0`: "same" if the radii are equal, else "concentric".
2. `d² == (r1 + r2)²`: "outside". `d² == (r1 - r2)²`: "inside".
3. `(r1 - r2)² < d² < (r1 + r2)²`: "crossing".
4. Everything else: "apart". O(1) per pair.

**Size of the numbers**
A coordinate difference reaches 2 * 10^9, its square 4 * 10^18 and the sum of two squares 8 * 10^18. That just fits a signed 64-bit integer (about 9.22 * 10^18). `(r1 + r2)²` reaches 4 * 10^18. A careful candidate works this out or moves to 128 bits; both are fine.

**Common wrong turns**
- `sqrt` and doubles. With centres `(-10^9, 0)` and `(10^9, 1)` and radii that add up to 2 * 10^9, the rings miss each other by about 2.5 * 10^-10, but the square root rounds to 2 * 10^9 exactly. An epsilon only moves the error to other inputs.
- Squaring in 32 bits and converting afterwards.
- Forgetting the ring that lies within the other without touching: `d < |r1 - r2|` is "apart" too, not "crossing".
- Testing "inside" before equal centres: two equal rings have `d² == (r1 - r2)² == 0`.

**Hint ladder**
1. Draw two rings and slide one towards the other. At which distances of the centres does the picture change?
2. What happens after the first ring has gone completely within the second?
3. Do you need the distance itself to compare it with a sum of radii?

**Follow-ups**
- Allow radius 0. A point on a ring then satisfies both tangent conditions at once (`r1 + r2 == |r1 - r2|`), so the rules need an order.
- Coordinates up to 10^18: 128 bits are still enough, since the sum of squares reaches 8 * 10^36 and the limit is about 1.7 * 10^38.
- Return the points the rings have in common. They are not rational in general; how would you report them?
- Given n rings, count the pairs that touch or cross without testing all pairs.
