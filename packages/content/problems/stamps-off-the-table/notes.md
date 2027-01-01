**Approaches** (`n` stamps)
- Play out every order of rounds: exponential.
- The order of the rounds does not matter, only the set of values named: it may not contain two values that differ by 1. All values are positive, so the best such set can always be played.
- Expected: add up the total worth of every value, then go through the values in increasing order. For each one, either skip it, or take it together with the best total that does not use the value one below. This is House Robber, with the values as houses.
- With an array indexed by value: O(n + largest value), at most 10^6 steps. With a hash map and sorted distinct values: O(n log n), whatever the largest value is. Then a gap between two values needs care: the pair 5 and 8 does not conflict.

**Common wrong turns**
- Greedy by largest value or by largest total worth. With worths 4, 9 and 8 for the values 2, 3 and 4, the 9 is the largest, but 4 + 8 is better.
- Taking either all odd or all even values. Sometimes two neighbouring values are both left out, as in the third sample.
- Treating neighbours in the sorted list of distinct values as conflicting, although their values are more than 1 apart.
- Counting a value only once instead of once per stamp.
- 32-bit overflow: the total reaches 10^11.

**Hint ladder**
1. Does it matter in which order you name the values 5 and 9? And 5 and 6?
2. When you name a value, why do you never want fewer than all of its stamps? What is then the only number you need per value?
3. Decide on the values from small to large. What do you need to know about the earlier decisions?

**Follow-ups**
- Return the values to name. (Keep the best total for every prefix of the values and walk back: a value was taken where the total went up.)
- In each round you get only one stamp of value `v`, and the others of that value stay on the table. (Same answer: once `v - 1` and `v + 1` are gone, nothing stops you from taking the rest.)
- The dealer takes away everything within `d` cents of `v`. (Combine a value with the best total over the values below `v - d`. A second pointer finds that prefix, so the scan stays linear after sorting.)
- The values go round in a circle, so that the largest possible value and 1 are neighbours. (Solve twice, once without the value 1 and once without the largest, and take the better.)
- Stamps are added one at a time and the best total is wanted after each. (A segment tree over the values, with four totals per node for taking or leaving its first and last value: O(log V) per stamp.)
