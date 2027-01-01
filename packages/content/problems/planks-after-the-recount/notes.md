A warm-up. In a trading interview the same task is usually told as an order book: a snapshot of price levels, then updates with the new size at a price. Most of the time goes into the follow-ups.

**Approaches**
- Search the list for the length at every recount: O(stock * recounts). Right, but 10^10 steps at the limits.
- Expected: put the stock in a hash map, overwrite or erase for each recount in order, and sort what is left. O((s + r) + k log k) for `k` lengths at the end.
- An ordered map gives the sorted result directly, at O(log) per recount. It is the better choice if the sorted stock is needed in between, not only at the end.
- Without a map: number all the notes, sort by length and then by number, and keep the last one of each length.

**Common wrong turns**
- Adding the counts instead of replacing them.
- Keeping lengths with a count of 0 in the result.
- Failing on a 0 for an unknown length, for example with Python's `del` or `pop` without a default.
- Applying the recounts sorted by length with a sort that loses their order.
- In C++, writing `stock[length]` just to look: it inserts an entry with count 0.

**Hint ladder**
1. For one length, which of the notes decide the result?
2. What do you need to look up for each recount, and how fast can that be?
3. When does the order of the lengths matter for the first time?

**Follow-ups**
- The recounts never end, and after each of them the three shortest lengths are wanted. (Ordered map: update in O(log k) and read the first three entries.)
- Only the `n` best lengths are kept in memory. What goes wrong when one of them sells out? (The next best was thrown away, so it cannot be filled in without asking the source again.)
- Notes carry numbers and can arrive late, twice or not at all. (Keep the highest number applied for each length and ignore older ones, or, with one gapless sequence for everything, hold back later notes until the gap is filled. If the gap stays, ask for a new full list. A removed length still needs its number, or a late note brings it back.)
- The full list itself is made while recounts are coming in. (Collect the recounts meanwhile, drop those that the list already includes, and apply the rest.)
- Lengths lie in a small range and speed is everything. (An array indexed by length, with the shortest length in stock remembered.)
