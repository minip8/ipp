**Approaches**
- Direct: counters keyed by (product, day) and a list of children per group. `worst` walks down from the group, skips products without looks and keeps the k worst in a heap of size k. O(products below the group * log k) per query. This is the usual interview answer. With 10^4 calls it can visit up to 25 million products in total (5000 products, 5000 queries): fine in C++, several seconds in Python. The largest test visits about 2 million, so a direct Python solution can pass.
- Faster queries: for each (group, day), keep the products that were looked at that day in sorted order. A `look` or `buy` moves one product in at most two of these orders, its shelf's and its department's. `worst` reads the first k. An ordered set gives O(log n) per record and O(k) per query. In Python, `bisect` on a list does well, because shifting a list of a few thousand entries is cheap.

**Comparing rates**
- Compare `a.buys * b.looks` with `b.buys * a.looks`. This is exact, and with at most 10^4 calls the products fit in 32 bits.
- Floats need an argument. Division is correctly rounded, so equal fractions give the same double. Two different fractions with denominators up to 10^4 differ by at least 10^-8, far more than the rounding error. So a double is safe as a sort key here (the Python solution uses it), but not for counts of any size.

**Common wrong turns**
- Dividing by zero looks, or listing a product with buys but no looks.
- Losing buys that came before the first look of the day. They count as soon as there is a look.
- Adding up looks over all days.
- Forgetting the products that stand directly in a department.
- In the sorted version: changing the counters while the product is still in the ordered set. Take it out, change, put it back.
- A size-k heap with the order the wrong way round: the product at the top must be the best of the k kept, as it is the one to be replaced.

**Hint ladder**
1. What do you have to store so that one `look` is cheap to record?
2. How do you get from a department to all its products?
3. How do you decide between 1/3 and 33/100 without rounding?
4. If `worst` is called far more often than the rest, what could be kept ready between calls?

**Follow-ups**
- `worst` over a range of days. (Rates do not add up, but looks and buys do. Sum both per product over the range, with prefix sums per product if the days arrive in order, then select.)
- Groups nested to any depth. (Each record then updates all its ancestors. Or number the tree in depth-first order, so that a group is a range of products.)
- A product moves to another shelf. Do its old looks move with it?
- One look at a product that nobody bought puts it at the top. (Ask for a minimum number of looks, or rank by a bound on the rate that takes the number of looks into account.)
- Far more records than one machine can take. (Partition by product, add up per minute, and let each partition return its own k worst to be merged.)
