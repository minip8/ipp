**Approaches**
- Copy the list into an array, then build from the middle: O(n) time, O(n) extra memory. Right, and a fair start.
- Find the middle with a slow and a fast pointer, split, recurse: O(n log n) time, O(log n) stack, no copy.
- Expected after the follow-up: build in list order. `build(m)` makes a tree of the next `m` records and moves a shared pointer past them: build the left part with `m / 2` records, take the record under the pointer as the root and step forward, then build the right part with the remaining `m - 1 - m / 2`. O(n) time and O(log n) stack. Only the length has to be known first.

**Why the in-order build works**
The shape of the tree depends only on the number of records, not on which ones they are. An in-order walk of that shape meets its places in search order, which is the order of the list. So the records can be dropped into the places one after another, and the list is never searched for a middle.

**Why the balance rule gives a low tree**
By induction, every tree built by the rule has the smallest height that its number of records allows, and that smallest height grows by at most one when a record is added. The two subtrees of a record differ by at most one record, so their heights differ by at most one.

**Common wrong turns**
- Taking the wrong middle when the number of records is even: the left side must get the extra one, so the root is at index `m / 2` counted from 0.
- Forgetting to cut the list before the middle, so that the left half runs on into the right half.
- Mixing up a record's number with its place in the list.
- Inserting the records one by one into a plain search tree: sorted input gives a chain, and O(n^2) time.
- Passing the moving pointer by value, so the right part starts at the wrong record.

**Hint ladder**
1. Which record must be the root if there are 7 records? If there are 8?
2. If the list were an array, how would you finish? What does the list make expensive?
3. In which order does an in-order walk visit the records of the finished tree?
4. Can you build the left subtree before you know which record is the root?

**Follow-ups**
- Do it without extra memory for the answer, when each record has room for two links and one of them is `next`. The in-order build reads `next` of a record when that record becomes a root, and never again, so the field can then hold the right child.
- The list is not sorted. Merge sort it first: O(n log n), and it needs no random access.
- Turn the tree back into a sorted list in place.
- Records are added and removed afterwards. What keeps the tree balanced (red-black, AVL), and when is building it again good enough?
- Reported in the same round, as a separate question: find the first place where a pattern of length m occurs in a text of length n. Comparing at every position is O(n * m), for example with `aaa...ab` in `aaa...a`. KMP precomputes, for every prefix of the pattern, the longest proper prefix that is also its suffix. After a mismatch the pattern moves on using that table and the text position never goes back: O(n + m).
