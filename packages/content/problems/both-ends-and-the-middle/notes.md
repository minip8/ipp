**Approaches**
- Every pair with a running sum: O(n²). Correct, and a good first answer.
- Group the days by value and test every pair inside a group with prefix sums. This is still O(n²) when many values are equal.
- Expected: one pass with a hash map, O(n). Let `P[i]` be the sum of the entries up to and including day `i`. The middle is `P[j-1] - P[i]`, so the pair is an echo if `v[i] = v[j]` and `P[j-1] = P[i] + v[i]`. For every day `i` store the pair `(v[i], P[i] + v[i])` with a count. At day `j` add the count of `(v[j], P[j-1])`, then store day `j`.

**Worth asking the candidate**
- What should two neighbouring days give? (Here the empty sum is 0, so they are an echo only if both entries are 0. The formula does this by itself, because `P[j-1] = P[i]` forces `v[i] = 0`.)
- Can entries be negative? (Yes, so prefix sums are not sorted and two pointers do not work.)

**Common wrong turns**
- Storing only the sum `P[i] + v[i]` and forgetting the value: days with different values can have the same sum.
- Storing day `j` before looking it up. A day whose entry and prefix sum fit would be paired with itself. With `[0]` the answer becomes 1.
- Using `P[j]` in place of `P[j-1]`.
- 32-bit overflow: prefix sums reach 10^14, and the answer reaches about 5 * 10^9 when all entries are 0.
- In C++, a hash of the pair that mixes badly, such as `v ^ sum`. A sorted map is fast enough.

**Hint ladder**
1. Write the sum of the middle with prefix sums.
2. Put everything that depends on `i` on one side and everything that depends on `j` on the other.
3. You are at day `j`. Which earlier days count, and how can you know their number without visiting them?

**Follow-ups**
- Return the longest echo instead of the count. (Store the first day for each key.)
- The middle must be `c` times the value at the ends. (Store `P[i] + c * v[i]`.)
- The ends need not be equal, but must add up to the middle. (`P[i] + v[i] = P[j-1] - v[j]`, so the key is a single number.)
- Entries arrive one at a time and the count is wanted after each. (The pass already works that way; memory grows with the number of different keys.)
