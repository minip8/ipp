**Key fact**
- The mex `n` always occurs (the whole row), and for `n >= 2` so does 0 (any part without the number 0).
- A mex `m` with `1 <= m <= n-1` needs a part that holds all of `0..m-1` and not `m`. The shortest part holding `0..m-1` is their span, so `m` occurs exactly when `m` lies **outside** that span.

**Approach**
- Insert the numbers in the order 0, 1, 2, ... When `m` goes in, the row has `m` numbers and so `m + 1` gaps. The two at the ends put `m` outside the span of the smaller numbers; the other `m - 1` put it inside. Later numbers never change which of these happened.
- So each `m` from 1 to `n-1` adds one to the variety in 2 ways and adds nothing in `m - 1` ways, whatever happened before. With `ways[j]` for `j` such additions: `ways[j] = ways[j] * (m-1) + ways[j-1] * 2`.
- The answer is `ways[k-2]` for `n >= 2`. O(n * k) time, O(k) memory.
- `n = 1` is special: the only part is `[0]`, so 0 is not a mex and the variety is 1.

**Common wrong turns**
- Trying all orders: fine to find the pattern for `n <= 8`, far too slow after that.
- Building the row from left to right, which needs to know the set of numbers used so far. Inserting by value needs only a count.
- Updating `ways` in place from low `j` to high, which uses the new `ways[j-1]`.
- Forgetting that `m = 1` is always outside (`m - 1 = 0`), so the variety is at least 3 for `n >= 2`.

**Hint ladder**
1. Which mex values occur in every order?
2. What is the shortest part that could have mex `m`, and when does it fail?
3. Put the numbers into the row from small to large. In how many of the places for `m` does mex `m` occur?
4. Does that count depend on where the smaller numbers went?

**Follow-ups**
- Many queries `(n, k)`: sort them by `n` and answer all of them in one run of the table.
- A closed form: the table is the product of `(2x + m - 1)` for `m = 1..n-1`, so the answer is `2^(k-2) * c(n-1, k-2)`, where `c` is the unsigned Stirling number of the first kind (permutations of `n-1` items with `k-2` cycles).
- The average variety: 2 plus the sum of `2 / (m + 1)` for `m = 1..n-1`, which grows like `2 ln n`.
- Much larger `n`: multiply the factors by divide and conquer with fast polynomial multiplication.
