The idea is quick to find. What is judged is whether the code stays short and right when lists run out one after the other.

**Approaches**

- Put everything in a set and sort: O(n log n), where `n` is the total length. A fair first answer, but it does not use that the lists are sorted.
- Expected: one pointer per list. A list that has run out counts as infinity. Take the smallest of the three fronts, append it, and move **every** pointer past **all** copies of it. Stop when all three fronts are infinity. O(n) time, O(1) extra memory besides the answer.
- The same loop, moving one pointer by one step each time and appending only if the value differs from the last one in the answer. Just as good.
- Merge `a` and `b`, then the result with `c`, using one helper that skips duplicates. Also O(n), with one extra list. Often the clearest code, since the helper has only two lists to handle.

**Common wrong turns**

- A main loop that runs while all three lists have items, then one loop for each pair, then one for each single list. It can be made to work, but it repeats the duplicate check seven times. Ask for a version without the repetition.
- Moving only one pointer when several fronts are equal, without comparing with the last value written.
- Skipping duplicates across lists, but not inside one list.
- A "last written" value that starts at 0 or -1, or an end marker of 2^31 - 1: both can be real times. Use an empty check, a wider type or a real infinity.
- Looking for the value in the whole answer so far: O(n^2). Only the last one can be equal, because the answer is sorted.
- In Python, `pop(0)` on a list moves all the other items.

**Hint ladder**

1. How would you merge two sorted lists? What changes with a third?
2. What could the front of a finished list be, so that you need no special case for it?
3. After you write a value, where can more copies of it be?

**Follow-ups**

- `k` lists in place of three: a heap with the front of each list, O(n log k), and the same check against the last value written.
- Return only the times that are in all three lists, or in at least two of them. With the first loop, count how many lists have the smallest value at the front before moving on.
- The lists are iterators or files that can only be read forward. What do you have to keep in memory? One value per list, and the last value written.
- One list is very short and the others are very long: find each of its values by binary search and copy the stretches in between.
