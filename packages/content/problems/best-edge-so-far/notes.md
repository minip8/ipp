**Approaches**
- After each trade, look through all scores: O(trades * traders).
- Expected: the edge is `(value - price) * quantity`, which covers buys and sells with one formula. Keep the scores in a hash map, and next to it a structure that gives the best one:
  - an ordered set of `(-score, trader)`: take out the old entry of this trader, put in the new one, read the first; or
  - a heap with **lazy deletion**: push `(-score, trader)` after every trade, and before reading the top, pop entries whose score is no longer the current one of that trader.

  Both take O(log n) per trade. For the heap this is amortised, since each entry is pushed once and popped at most once.

**Common wrong turns**
- Keeping only the best score and trader seen so far. Scores can fall, and when the leader's does, the next leader can be anyone.
- Rescanning only when the leader's score falls. It is right, but a leader who keeps losing makes it as slow as the full scan.
- Starting the best score at 0: if everybody is below zero, somebody still leads.
- The wrong sign for sells. `(value - price) * quantity` with a negative quantity is already right.
- Ties. A max-heap of `(score, trader)` puts the largest number first, so negate one of the two.
- 32-bit overflow: one trade can be worth 10^10 and a score can reach 10^15.

**Hint ladder**
1. Write the edge of a buy and of a sell. Can one formula do both?
2. The leader makes a bad trade. What do you need to know now?
3. Which structure gives the best entry quickly while entries change? If it cannot change an entry in the middle, how do you notice that one is out of date?

**Follow-ups**
- A trade is cancelled later. (Keep its edge by trade id and subtract it. It is one more score change, so the same structure works. A trader with no trades left must disappear from it.)
- Show the best `k`. (Ordered set: read the first `k`. Lazy heap: pop `k` valid entries, skip repeats of the same trader, and push them back.)
- Score all trades against the **latest** reference value instead of the value at the time. (Every trader has cash and a position, and the score is `cash + position * value`. One new value changes all scores at once, so the entries in the heap are all out of date. A scan per new value is the simple answer.)
- Several threads report trades. (One thread that owns the scores and reads from a queue is simpler than locking two structures together.)
