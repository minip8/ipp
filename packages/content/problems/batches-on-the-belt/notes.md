**Approaches**
- Read every jar and count the changes: O(n), up to 10^9 reads.
- Expected: stand on the first jar of a batch, binary search for the first jar with a larger number, and continue from there. One search per batch, O(k log n).
- Galloping: from the first jar of a batch look 1, 2, 4, 8, ... jars ahead until the number changes, then binary search in the last gap. A batch of m jars costs O(log m), which is O(k log(n / k)) in total. It is better when there are many short batches, and never worse than O(n), so it is also safe when k turns out to be large.
- Divide and conquer: a stretch whose first and last jar have the same number holds one batch; otherwise split it in two. Also O(k log n). When adding the halves, subtract one if the batch continues across the middle.

**Common wrong turns**
- Searching for `number + 1`: the next batch can have any larger number. Search for the first jar that differs.
- Jumping a fixed distance, such as the square root of n, and counting when the number changed: this misses batches that lie completely between two reads.
- Galloping and then counting from the jar where the gallop landed. That jar need not be the first of its batch, and whole batches may have been passed. The binary search back to the boundary is what makes it right.
- In divide and conquer, adding the halves without looking at the middle counts one batch twice.
- Going past the end: the last batch has no jar after it. Let the search end at `n`, and never read there.
- Starting with the last jar read as 0 or -1: batch numbers can be negative.

**Hint ladder**
1. You are on the first jar of a batch. Which jar would you like to look at next?
2. All jars of this batch come first and all larger numbers after them. How do you find the boundary?
3. If batches are short, is it sensible to search the whole rest of the belt each time?

**Follow-ups**
- Return the number of jars per batch as well. (The distances between the boundaries, no extra reads.)
- When is a plain scan better? (When k log n is about n or more. On a real array a scan is also kind to the cache, so the crossing point comes earlier than the count of reads suggests.)
- Find the most common batch number. (From the same boundaries. If it is known to fill more than a quarter of the belt, it must appear on one of the jars `n/4`, `n/2` and `3n/4`, rounded down; only those three need testing.)
- Each read fetches a page of 1,000 jars. (Use the whole page: count the changes inside it, and search only from its last jar.)
