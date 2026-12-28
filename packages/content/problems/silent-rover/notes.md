**Approaches**
- Any valid string (often asked first): take one possible start, add its shortest route to the lift, move all other possible positions by the same commands, and repeat with one that is left. Each round removes at least one position, so it ends. It is polynomial but not shortest.
- Expected: breadth-first search over **sets of possible positions**. Start with all floor cells. A command maps the whole set; positions that reach the lift drop out. The first time the set is empty, the string is shortest.
- With at most 25 cells a set is an `int`, and a move is a few bit operations: `((s & canMove) << 1) | (s & ~canMove)`. There are up to 2^24 sets in theory, but far fewer are reached (some ten thousand for 5 by 5), because positions merge and never split.
- Alphabetical order: try `D, L, R, U` in this order. The queue then holds the sets of each length in the order of their smallest strings, so the first string found is the right one.

**Common wrong turns**
- Searching from each start on its own and joining the routes without moving the other positions.
- Letting the rover leave the lift again: it must drop out of the set.
- Marking single cells as visited instead of sets.
- Removing positions that bump into rock. They stay, and this is what makes positions merge.
- Storing the whole string with every set. It works here; a parent link per set is cheaper.

**Hint ladder**
1. You do not know where the rover is. What do you know after a few commands?
2. What does one command do to that knowledge?
3. What are the start and the goal of a search over such states?

**Follow-ups**
- The cave is 100 by 100 and any valid string will do. How long can yours get?
- A better search: a lower bound for a set is the longest route to the lift from any of its positions. Use it for A*.
- The rover reports whether it bumped into something. How does the state change?
- The cave has pits that must be avoided.
