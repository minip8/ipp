**How it is built up in an interview**
1. Only the fan at the back. Walk towards the door and keep the tallest height passed so far: fan `j` is visible if `max(heights[j], viewer) >= tallest`. O(n).
2. Everyone. Repeating part 1 is O(n^2); the goal is O(n).

Agree on the rule first. In the better-known version of this puzzle a person is hidden as soon as somebody in between is as tall as the **shorter** of the two, which gives other answers.

**Approaches**
- Expected: let `p` be the nearest fan in front who is strictly taller than fan `i`.
  - Everyone between `p` and `i` is visible, since nobody there is taller than `i`. That is `i - p - 1` fans.
  - From `p` on, the viewer's own height no longer helps. Fan `j <= p` is visible exactly if nobody between `j` and `i` is taller than `j`. Those are the entries of a stack of heights that never increase towards the back, from `p` down.
  - If there is no such `p`, all `i` fans in front are visible.
- The stack keeps equal heights, so merge them into one entry with its last position and the number of fans up to and including it. Then each step pops entries for good and reads one: O(n). A binary search on the unmerged stack is fine too, O(n log n).

**Common wrong turns**
- Answering with the number of popped entries: that solves the better-known puzzle.
- Counting only the stack. Short fans between `p` and `i` are visible here although taller ones stand behind them.
- Popping equal heights and losing them: a shorter fan further back sees all of them.
- Keeping equal heights as separate entries and walking over them each time: O(n^2) when everyone is equally tall.

**Hint ladder**
1. Solve it for the fan at the back only. What do you have to remember while walking forward?
2. Up to which point is everybody visible, without checking?
3. Beyond that point, does the viewer's height still matter? Which fans are left?

**Follow-ups**
- Fans turn around and look both ways. (Run it on the reversed line as well and add.)
- Return how many pairs see each other, without the array.
- New fans join at the back one at a time, and each wants the count at once. (The stack already works that way.)
- What changes if equal heights block the view?
