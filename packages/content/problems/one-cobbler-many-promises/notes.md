**Approaches**
- Try every order: n!, useful only to check small cases.
- `allOnTime` and `worstDelay`: sort by promised minute, earliest first (EDF), and add up the minutes. The worst delay is the largest `done - promised`, or 0. All are on time exactly if it is 0. O(n log n).
- `mostOnTime` (Moore-Hodgson): go through the repairs in the same order and accept each one. Whenever the accepted work ends after the promised minute of the newest one, drop the **longest** accepted repair, which a max-heap finds. The answer is how many are left. O(n log n).
- A table `least[k]`, the least work with which `k` of the repairs seen so far can be on time, also solves the last part, in O(n^2). It is a good step towards the heap.

**The proof they ask for (exchange argument)**
1. Take any order. If it is not sorted by promised minute, two neighbours `a`, `b` exist with `a` before `b` and `promised(a) > promised(b)`.
2. Swap them. Everything else is done at the same minute as before, because the two together take the same time.
3. `b` is now done earlier, so its delay does not grow. `a` is now done when `b` was done before, say at `T`. Its delay is at most that of `b` before the swap, since `T - promised(a) < T - promised(b)`.
4. So the worst delay does not grow. Each swap removes one pair in the wrong order, so after finitely many swaps the order is sorted. Repairs with the same promised minute can stand in any order: among them, the last one decides, and it is done at the same minute either way.

This proves `worstDelay`, and `allOnTime` is the case of 0.

**Why dropping the longest is right**
After each repair, the accepted set has the largest possible size for the repairs seen so far and, among the sets of that size, the least total work. Before the newest repair everything fitted. Dropping one that takes at least as long as the newest one leaves every repair done no later than before, so one drop is always enough.

**Common wrong turns**
- Sorting by length, or by slack (`promised - minutes`). For `[1, 2], [10, 10]` slack puts the long one first: the short one is 9 minutes late instead of the long one being 1 late.
- Dropping the newest repair instead of the longest one.
- Counting the repairs that are on time in the sorted order as the answer to `mostOnTime`: one long early repair can make all the others late.
- `done < promised` instead of `<=`.
- 32-bit overflow: the work adds up to 10^14.

**Hint ladder**
1. Two repairs, both begun now. When does their order matter, and who should go first?
2. In a longer list, what changes for the others if two neighbours swap places?
3. For the third question: you have just become late and must give up one repair. Which one helps most with everything that follows?

**Follow-ups**
- Shoes arrive during the day, `[arrives, minutes, promised]`. (If work may be interrupted, always work on the arrived pair with the earliest promise, using a heap; this meets all promises whenever that is possible. Without interruptions it is NP-hard, because it can be worth waiting for a pair that is about to arrive.)
- Each repair pays a different amount if it is on time. (NP-hard in general, as it contains the knapsack problem. With whole minutes: sort by promise, then a knapsack over the time used.)
- Smallest **sum** of the times at which repairs are done? (Shortest first, by the same kind of swap.)
- Two cobblers. (NP-hard already when all promises are equal: it is splitting the work into two halves.)
- Return the order as well. (For the third question: the accepted ones by promised minute, then the dropped ones.)
