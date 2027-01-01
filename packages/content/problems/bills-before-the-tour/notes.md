**Approaches**
- Add up all bills up to the day at every question: O(bills) per question, up to 2.5 * 10^9 steps.
- Prefix sums over the days: O(1) per question, but a change touches every day from the bill's day to the last one, up to 10^5 steps.
- Expected: a Fenwick tree (or segment tree) over the days that holds the amount due on each day. A change subtracts the old amount on the old day and adds the new amount on the new day; a question is `savings` minus the sum over days `1..day`. O(log days) for both.
- Also good: cut the days into blocks of about 300 and keep a sum per day and per block. O(1) per change, about 600 steps per question.

**Ask about the numbers first**
Which method is right depends on how often bills change. With only a few hundred changes, rebuilding the prefix sums after each of them is simple and fast enough, and a candidate who asks deserves credit. Here up to 5 * 10^4 changes are allowed.

**Common wrong turns**
- Building the tree over the bills instead of over the days. A question asks about all bills **up to a day**, and the bills are not sorted by day.
- Subtracting the old amount on the new day, or forgetting to store the new `[amount, day]` for the next change of the same bill.
- Leaving out the bills of the day itself.
- Index 0 in a Fenwick tree: `i += i & -i` never leaves 0. Days start at 1 here, so no shift is needed.
- 32-bit sums: the bills add up to as much as 5 * 10^10.
- Sorting bills and requests for one sweep over the days: the answer depends on the order of the requests as well.

**Hint ladder**
1. Suppose no bill ever changes. How would you answer many questions quickly?
2. What does one change do to that table, and how much of the table does it touch?
3. Can you keep sums over groups of days, so that a change touches few groups and a question needs few of them?

**Follow-ups**
- Days go up to 10^9, and all requests are known in advance. (Collect the days that occur, sort them and number them. Without knowing the requests: an ordered tree with sums, or a segment tree that creates its nodes when needed.)
- On which day does the account first go below zero? (Amounts are not negative, so the balance never rises from one day to the next: walk down the Fenwick tree, O(log days).)
- There is income too. Does the previous answer still work? (No, the balance can then rise. Use a segment tree that keeps the lowest prefix sum of each range.)
- Interest is paid on the balance every day, and charged at the same rate when it is negative. (A bill then also costs the interest it would have earned. Discount every amount to day 0, sum the discounted amounts and scale the result to the day of the question.)
