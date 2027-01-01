**Approaches**
- Search over all positions of the frogs: exponential. Fine only as a check on tiny ponds.
- Expected: a frog's pad number never changes its remainder when divided by 3, so the pond is three separate rows. In each row, every fly to the right of the **first** frog can be eaten, and no other fly can. One pass with three flags: O(n) time, O(1) space.

**Why every fly after the first frog can be eaten**
Take one row, where a hop is now a single step. Move the rightmost frog first, all the way to the end. Then move the next one to the pad just before it, and so on. Each frog passes over every pad up to the place where the next frog started, and that pad was left when the next frog moved away; the only exceptions are at the end of the row, where the pads are already taken by frogs that ate what was there. So every pad after the first frog is landed on at some time, or had a frog to begin with. Flies before the first frog are safe, because frogs only move right.

**Common wrong turns**
- Simulating from left to right: the first frog gets stuck behind the next one. The order matters for a simulation, but not for the count.
- Letting each frog eat only the flies up to the next frog, and losing those after the last one, or counting a fly once for every frog to its left.
- Treating a hop as a slide that also eats the flies on the two pads in between.
- Planning which frog gets which fly. There is nothing to share out: one frog per row is enough to decide the count.

**Hint ladder**
1. Which pads can one frog ever land on?
2. Can frogs on pads 0 and 1 ever get in each other's way?
3. Within one such group, which fly can nobody reach?
4. Can a frog in front really stop the one behind it from being useful?

**Follow-ups**
- Hops of `k` pads: `k` flags instead of three.
- Return a list of hops that eats all these flies. (In each row, take the frogs from right to left and move each as far as it can go.)
- Flies have different values, some negative, and frogs may stop anywhere. (Now it matters where a frog stops: in each row, the pads that get landed on are a choice per frog, which leads to dynamic programming.)
- A frog may not hop over another frog. Does the count change? (Now the three rows can block each other. Moving the rightmost frog of the whole pond first does not solve it either: with `FF.*`, the frog on pad 0 would have to pass the one on pad 1, which has no hop left.)
