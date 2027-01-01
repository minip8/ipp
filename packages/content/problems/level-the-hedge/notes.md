**Approaches**
- Expected: simulate. Each night, build the new row from the old one; stop when they are equal. With `n` bushes and heights up to `H` it takes at most about `(n + H) / 2` nights, so O(n * (n + H)).

**Why it ends**
A bush that is level with a neighbour, or between its two neighbours, never changes again. Gaps around the remaining highs and lows shrink by up to 2 a night. Once they are 1, a zigzag such as `0 1 0 1 0` swaps its highs and lows every night and loses one bush at each edge.

**Common wrong turns**
- Changing the row in place: bush `i + 1` is then compared with the new height of bush `i`. In the example that gives `[5, 3, 5, 3, 3]` after night 1 too, but `[0, 1, 0, 1]` comes out as `[0, 0, 0, 1]` instead of `[0, 0, 1, 1]`.
- Copying the reference and not the row (`old = heights` in Python).
- "Lower than or equal to": a bush level with one neighbour does not change.
- Rows of one or two bushes, which have no inner bush.
- Stopping after a fixed number of nights.

**Hint ladder**
1. Work out one night by hand. Which heights do you compare with?
2. Where do you put the new heights while you still need the old ones?
3. How do you know you are done?

**Follow-ups**
- Use O(1) extra memory. (Keep only the old height of the previous bush.)
- Also return the number of nights.
- Most bushes settle early. How do you avoid looking at all of them every night?
- The heights go up to 10^9. How do you skip many nights at once?
