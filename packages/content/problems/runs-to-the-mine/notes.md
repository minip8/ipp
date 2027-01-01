**Approaches**
- Search the right list from its start for every passage: O(runs * (n + m)), too slow for long lists.
- Expected: one index into each list. For each passage, move the index past the openings before the current time. If the list has ended, return -1; otherwise take that opening and step past it. Both indexes only move forward, so the whole thing is O(n + m).
- Binary search for each passage also works if it starts from the first unused opening.

**Common wrong turns**
- A binary search over the whole list for the first time `>= now`. With `toMine = [5]`, `toCamp = [5, 5]` and two runs, it takes the opening at 5 to the mine twice. The answer is -1.
- Looking for a time strictly after `now`. That avoids using an opening twice, but misses going out and back at the same time.
- Pairing `toMine[i]` with `toCamp[i]`.
- Returning the time of the last passage to the mine when the way back is missing.
- Checking only `runs <= min(n, m)`: some openings are never usable.

**Hint ladder**
1. Play the example by hand. Which openings will the miner never need to look at again?
2. What do you have to remember about each list between two passages?
3. What happens when both gates open at the same time?

**Follow-ups**
- Is taking the first opening every time the best plan? (Yes. Being somewhere earlier is never worse, since the miner could wait there, so any plan can be changed to the first openings without ending later.)
- A passage takes `d` minutes. (Set the time to the opening plus `d`. Nothing else changes.)
- Many questions with different `runs` for the same lists. (One walk gives the end of every run; store them and look each up.)
- The same test also asked for the item with the best ratio of rating to price. (Compare `a / b` with `c / d` as `a * d` and `c * b` in 64 bits, not as floating-point numbers, and agree on ties.)
