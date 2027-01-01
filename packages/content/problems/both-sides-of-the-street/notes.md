Ask for a simple approach first, then a better one, with the cost of each.

**Approaches**
- Brute force: a bubble or selection sort that compares parity first and value second. O(n^2) time, O(1) extra memory.
- Copy the even and the odd numbers into two lists, sort each, and write them back. O(n log n) time, O(n) extra memory.
- Partition in place with two pointers, as in quicksort with "is even" as the test, then sort each part. The partition is O(n), and the total is O(n log n) without a second array (apart from what the library sort uses).
- One sort with the key `(is odd, value)`. Same cost and the least code.

**Why the partition may mix up the order**
Swapping from both ends does not keep the order inside a group. That does no harm here, because each group is sorted afterwards, and equal numbers cannot be told apart.

**Common wrong turns**
- `x % 2 == 1` as the test for odd in C++ or Java: `-3 % 2` is `-1` there. Use `x % 2 != 0` or `x & 1`.
- Sorting everything first and then partitioning with swaps from both ends, which destroys the order again. Sorting first works only with a stable partition.
- A comparator that returns true for two equal numbers, for example with `<=`. `std::sort` needs a strict order, and breaking that is undefined behaviour.
- Going out of range in the two-pointer loops when all numbers are even or all are odd.

**Hint ladder**
1. What must be true of two neighbours in the finished array?
2. If all even numbers were already on the left, what would be left to do?
3. Can you get them there in one pass, without a second array?
4. Could a single sort do it all? What would it compare?

**Follow-ups**
- Keep the numbers of each side in their original order instead of sorting them. With a second array that is O(n). In place, split the array in halves, solve each half and rotate the middle part: O(n log n) moves.
- The odd side is walked from east to west. Only the comparison of two odd numbers changes.
- The numbers lie in a small range. Count each value and write the counts out in order: O(n + range).
- Two threads are available. After the partition the two parts are independent, so each thread can sort one. What if nearly all numbers are even?
- Can the running time go below n log n in general? Not with comparisons: if all numbers are even, this is plain sorting. Radix sort avoids comparisons for fixed-width integers.
