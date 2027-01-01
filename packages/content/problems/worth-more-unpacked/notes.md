**Approaches**
- Unpack every hamper on its own, down to the single items. Right, but hampers share parts: if each level holds two different hampers of the level below, 19 levels mean half a million visits for one hamper, and thousands of hampers can sit on top.
- Expected: each good has two numbers that do not depend on who asks: what its single items cost, and what they bring. For a single item these are `cost` and `cash`; for a hamper they are the sums of `count * number` over its parts. Compute each once, by DFS with memoization or in topological order, then compare with the hamper's own prices. O(goods + rows).

**Why never both ways**
- Way 0 earns `itemsCash - cost[h]` and way 1 earns `cash[h] - itemsCost`. Their sum is `(itemsCash - itemsCost) + (cash[h] - cost[h]) <= 0`.

**Common wrong turns**
- Mixing up the sides. You buy at `cost` and sell at `cash`, so each way needs one number of each kind. A single "value" per good is not enough.
- Valuing an inner hamper at its own market price. In the example that gives hamper 4 a profit of 1 instead of 3.
- Assuming that parts have smaller numbers than the hamper.
- 32-bit overflow: the single items of one hamper can be worth 10^15.
- Building a full table of item counts for every hamper: right, but up to (hampers * single items) in size. Only the two sums are needed.

**Hint ladder**
1. What do you need to know about the contents of a hamper to decide on a deal?
2. Two hampers both hold hamper 7. What work is done twice?
3. In which order can you go through the goods so that all parts are finished before the hamper?

**Follow-ups**
- Inner hampers may be traded too. Then the least a hamper costs, bought or built from its own parts, is `min(cost[h], sum of count * least(part))`, and the most it brings, sold or taken apart, is the matching `max`; the order of work stays the same.
- The input may have cycles. With a topological order, the goods that never become ready are those on a cycle or holding one; with DFS, keep an "in progress" mark.
- The price of one single item changes at a time. Update only the hampers that hold it, directly or through others: with the count of that item in each of them, one addition per hamper.
- Only a limited quantity is on offer at each price. How many hampers can be traded, and can two deals compete for the same items?
- Every trade has a fee.
