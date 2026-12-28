**Approaches**
- Second by second: up to 10^9 steps, too slow. Fine as a first version.
- Expected: one stretch between two changes at a time. Within a stretch the direction is fixed, so once the marble is stopped it stays stopped: leave the stretch at once. A stretch costs at most `max(rows, cols)` steps.
- O(1) per stretch: precompute for every cell and direction how far the marble can roll, and move by `min(that, seconds)`. O(rows * cols + tilts).

**What the interviewer looks at.** The task is easy and the time short, so the code counts: a table of directions instead of four copies of the same branch, one place that handles a stretch, and no special case for the last one (add a change at `end`).

**Common wrong turns**
- Rolling to the wall at once and ignoring the number of seconds.
- Forgetting the stretch after the last change, or the flat one before the first.
- Changes at or after `end`: the stretch must be cut off at `end`, and its length must not become negative.
- Treating "flat" as a direction that stops the program instead of a stretch with no movement.
- Leaving the loop over all stretches, not only the current one, when the marble is stopped.

**Hint ladder**
1. During which times does the direction stay the same?
2. The marble is stopped by a block. What must happen before it can move again?
3. How many steps can one stretch take at most?

**Follow-ups**
- A million changes on a large tray: precompute the distances.
- The tray has holes: return where and when the marble falls in.
- Many marbles that block each other. In what order do you move them?
- The marble gets faster the longer it rolls in one direction.
