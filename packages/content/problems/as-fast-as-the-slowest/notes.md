**Approaches**
- Buy one machine at a time, always for the slowest station, until the money does not suffice. This is right: as long as that station stays as it is, nothing else makes the factory faster. But with cheap machines and a large budget it takes up to 10^9 purchases, even with a heap.
- Expected: binary search on the answer. To reach speed `S`, station `i` needs `ceil(S / speed[i])` machines, so it must buy `ceil(S / speed[i]) - 1`, which equals `(S - 1) / speed[i]` in whole-number division. Add up the cost and compare it with the budget. A higher `S` never costs less, so the affordable speeds are exactly those up to some limit. O(n log answer).

**Bounds of the search**
- Low: the smallest `speed[i]`, which costs nothing.
- High: for each station, its speed if it got the whole budget, `speed[i] * (budget / price[i] + 1)`. The smallest of these values is a limit for the factory. It can reach about 10^16.

**Common wrong turns**
- Overflow. The answer does not fit in 32 bits. With a careless upper limit, such as 10^16 for every input, the cost of a single station can reach about 2 * 10^18 and the sum overflows 64 bits as well. Stop adding as soon as the budget is exceeded. With the upper limit above, no single station ever costs more than the budget.
- Forgetting that the first machine is already there.
- Computing `ceil` with floating-point division: wrong for large values.
- A binary search that never ends, because `low = middle` is used with a middle that is rounded down.
- Spending the budget in proportion or on the best speed per price. A station that is not the slowest does not need more.

**Hint ladder**
1. Somebody claims the factory can reach 1000 per hour. How do you check that?
2. If 1000 is possible, what do you know about 999? If it is not, what about 1001?
3. What is the smallest speed you are sure of, and which one is certainly too high?

**Follow-ups**
- Also return what to buy. Use the counts for the best speed; some money may be left over. These counts are also the cheapest way to reach that speed.
- Which speeds can be the answer at all? Only multiples of some `speed[i]`, because the slowest station runs at such a multiple. The search over whole numbers ends on one by itself.
- Each further machine for a station costs more than the one before. The check still works if the cost of `k` machines can be computed quickly, since the cost still grows with the speed.
- Old machines can be sold, or moved to another station. What changes in the check, and is a higher speed still never cheaper?
- Now the chocolates may take one of several lines, each with its own stations, and the budget is shared. The speeds of the lines add up, so one search is not enough: the best split of the money has to be found as well.
