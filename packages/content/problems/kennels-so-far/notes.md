**Approaches**
- Sort and sweep all stays again after every call: O(n^2 log n).
- Ordered map from day to change (+1 on `arrive`, -1 on `leave`), walked from the start after every call: O(n^2), about 10^8 steps of a tree walk for the largest input. A good first version to write down.
- Expected: a segment tree over the days that occur in `stays`, sorted, with "add 1 to a range" and "largest value of all". Each call costs O(log n). Nothing has to be pushed down: a node keeps what was added to its whole range, and its best is that plus the better of its two children. The answer is the best of the root.
- If the calls really arrive one at a time and the days are not known in advance: create tree nodes only when needed, over days 0 to 10^9. About 30 levels instead of 15.

**Useful to notice**
- The answer never goes down, and one call raises it by at most 1.
- Only days on which a dog arrives can start a new maximum.

**Common wrong turns**
- Counting how many earlier stays overlap the new one. Stays that all overlap the new one need not overlap each other: `[0, 3], [5, 8], [2, 6]` needs 2 kennels, not 3.
- Treating `leave` as a day of the stay. In the tree the range ends just before the position of `leave`.
- A heap of leaving days, as in the version with all bookings known: it needs the stays sorted by `arrive`.
- An array with one entry per day, with 10^9 days.

**Hint ladder**
1. How would you answer once, when all stays are known?
2. Which part of that work is the same after the next call?
3. One stay adds 1 to a range of days, and you want the largest value overall. Which structure does both quickly?

**Follow-ups**
- A booking is cancelled. (Add -1 to its range. The answer can then go down, and the tree needs no change.)
- There are only `k` kennels: refuse a stay if they would not be enough. (Ask for the largest value within the range first, and add only if it is below `k`.)
- Tell each caller the number of their kennel at once, the lowest one that is free for the whole stay, or refuse. (Keep the stays of each kennel in an ordered map. This can refuse a stay that the peak count would allow, as earlier dogs cannot be moved: with two kennels, `[0, 2]` and `[5, 8]` go to kennel 1 and `[1, 4]` to kennel 2; then `[3, 6]` fits in neither, though at most two dogs are ever there at once.)
- On which days is the peak reached? (Walk down the tree to a child that has the best value.)
