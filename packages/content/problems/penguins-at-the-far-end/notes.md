**Approaches**
- Try every order of slides: right, and only usable for about a dozen squares.
- Play the best order square by square: O(n^2) or worse.
- Expected: one pass from the left. Count the penguins seen so far. Every time a run of `k` empty squares ends, each of those penguins will cross this run in a slide of its own: add `penguins * (k + 1)`. O(n) time, O(1) memory.

**Why it works**
- The squares do not depend on the order. Each penguin crosses every empty square that was to its right exactly once.
- So only the number of slides matters, one clap each. A slide always crosses a whole run of empty squares, and a slide never adds to the runs that lie to the right of any penguin. So a penguin slides at most once for each run to its right.
- This limit is reached by always sliding the leftmost penguin that can slide. The penguins then gather in one block in front of the next run, and the whole block crosses it, one penguin after the other, before anything further right has moved.

**Common wrong turns**
- Sliding the rightmost penguin first. Then every penguin slides at most once, which gives the fewest claps.
- Counting `+ 1` for each empty square instead of for each run. `"P..."` is worth 4, not 6.
- Adding something for the run at the left end, before the first penguin. With zero penguins seen the formula gives 0 by itself.
- Missing the run that ends at the end of the lane.
- 32-bit overflow: 50000 penguins and 50000 empty squares give about 2.5 * 10^9.

**Hint ladder**
1. Play `"P.P.."` in both orders. Which part of the claps is the same?
2. How many times can one penguin slide at most?
3. Who should slide first so that every penguin stops as often as possible?
4. What does one run of empty squares add to the total?

**Follow-ups**
- The smallest total. Slide from the right: each penguin with an empty square somewhere to its right slides exactly once. That is the same number of squares plus the number of these penguins.
- A slide over `d` squares earns `d * d` claps. The order now matters for the squares too, and few long slides are better than many short ones: start from the right.
- Return the slides themselves. There can be about n^2 / 6 of them (a block of n / 3 penguins, then single penguins with one empty square between), so the output alone takes that long.
- The lane arrives as a stream. The running total needs only the number of penguins and whether the last square was empty: an empty square adds `penguins`, and the first one of a run adds `penguins` once more.
