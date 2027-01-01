**How it is built up in an interview**
1. Does any book repeat at all? A hash set, stopping at the first number that is already in it.
2. Which books repeat, and how often? A hash map from book to count.
3. Order them by count, ties by first loan, without a comparison sort.

**Approaches**
- Count, then sort by `(-count, first position)`: O(n + d log d) for d different books. Correct, but not what part 3 asks for.
- Expected: a count is between 1 and n, so it can be an index. Go through the books in the order of their first loan and append each one to the bucket of its count. Then read the buckets from the highest count down to 2. O(n) time and memory. Appending in first-loan order settles the ties.

**Common wrong turns**
- Filling the buckets from a hash map that does not keep insertion order, such as `unordered_map` in C++. Go through `loans` again or keep a list of first sightings. A Python dict and a JavaScript `Map` do keep the order. A plain JavaScript object does not: it lists integer-like keys in ascending order.
- Building the buckets from the lowest count up and then reversing the whole result: this reverses the ties too.
- Using the book number as an array index, as it goes up to 10^9.
- Returning books that were borrowed once.

**Hint ladder**
1. Which two facts about each book decide its place in the answer?
2. How large can a count get, compared with the length of the input?
3. If you had one list for every possible count, in which order would you fill them so that ties come out right?

**Follow-ups**
- How many buckets can be non-empty? (Counts add up to n, so there are only O(sqrt n) different counts.)
- Only the k most borrowed books are wanted. (Stop reading the buckets after k books.)
- The loans do not fit in memory. (Split them into files by a hash of the book, so that all loans of a book are in one file. Count each file on its own, keeping the position of the first loan, then order the results.)
- Loans keep arriving and the order is asked for at any time. (Keep the books grouped by count and move a book up one group per loan, as in an LFU cache. To keep ties by first loan, each group has to be ordered by first loan.)
