**Approaches**
- Store kites and layers only, and work out everything in `inspect`: not enough, because being steady depends on what the wind did earlier.
- After every layer change, recompute the wind at every kite from all layers: right, but O(kites * layers) per change, up to 30,000 forces.
- Expected: keep the wind **per height in use**, not per kite. A layer change adds (new force - old force) to each of these heights, O(heights in use). For each height also keep `calmSince`, the time the wind last came down to the limit there. For each kite keep its height and `movedAt`. Then a kite is steady when `wind[h] <= limit` and `time - max(movedAt, calmSince[h]) >= rest`. The wind at a height that was not in use is summed over the layers once, when the first kite arrives.

**Things to ask the candidate**
- Is anything gained by a list of steady kites? (At 300 kites a scan per inspection is enough. With many more, see the follow-ups.)
- When does a rejected call have side effects? (Never. Check first, then change, and move the clock last.)

**Common wrong turns**
- A flag `steady` that is set when the wind calms down. Nothing happens at the moment a kite becomes steady: it depends on the time of the question.
- Rounding the sum instead of each force. With each force rounded on its own, the update by difference is exact in whole numbers; with floating-point forces the sum would drift.
- Starting the wait again on every layer change. Only coming down from above the limit does that.
- Returning all steady kites of ours when no rival is steady. The list is empty then.
- Letting a call that changes nothing move the clock. Later calls are then rejected by mistake.
- Keeping heights that no kite uses any more. Each layer change gets slower over time. When the last kite leaves a height, its entry can go: a kite that arrives later starts its own wait anyway.
- `strength * 10000` reaches 10^10 and does not fit in 32 bits.

**Hint ladder**
1. Which past events can still influence whether a kite is steady now? Can you keep them as one or two times?
2. Ten kites hang at the same height. What do they share?
3. One layer changes. By how much does the wind at a height change?

**Follow-ups**
- 10^5 kites and many inspections. (Keep the steady kites of each side ordered by height. A heap holds the times at which waiting kites will be steady; before an inspection, pop those that are due. An entry is out of date if the kite has moved or its wind has been too strong since, which a version number per kite shows: lazy deletion.)
- Each force may be a fraction. What would you do about rounding errors in a running sum? (Recompute from the layers now and then, or use fixed-point numbers.)
- Return also the time at which the answer will next change if nobody does anything. (The earliest `max(movedAt, calmSince) + rest` in the future, over kites in calm wind, is the first time it can change; not every such moment changes the answer.)
