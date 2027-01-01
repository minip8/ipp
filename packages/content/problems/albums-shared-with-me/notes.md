**Approaches**
- Collect everything inside each shared album and drop the shared ones found there. Right, but it walks the same albums again for every share that contains them.
- Walk up: keep a set of albums per person. A shared album is a source if no album above it is in the set. Moving an album only changes one parent pointer. This is the natural first answer. A query costs O(shares * depth), which is slow when hundreds of shared albums sit at the bottom of a deep nest: the largest test makes it take about 2 * 10^8 steps, far too many for Python.
- Expected: walk up, but remember within one query what was found. For every album passed on the way, note whether it or anything above it is shared, and stop at the first album already known. Each album is walked through once, so a query is O(albums), plus sorting the answer. A walk down from the outermost albums that stops at the first shared album is equally good; it needs lists of children, built for each query or kept up to date by `move`.

**How it is built up in an interview**
1. A fixed tree and one question: where does this person's access come from?
2. Moves. Ask what must be updated. With parent pointers: one number.
3. Taking a share back. A share hidden under a wider one has to reappear, so it must never have been thrown away. (This stage is our addition; the report has only the query and the moves.)

**Common wrong turns**
- Dropping the inner share when an outer one is added. After `unshare` or `move` the inner one may count again.
- Storing for every album who can see it. A move or an `unshare` then has to repair a whole subtree.
- Checking only the direct parent. The album that hides a share may be many levels up.
- Moving without the check for circles; a later walk up may never end. The check is the same walk, from `into`, looking for the album being moved.
- Keeping what was remembered from one query to the next: a move or a changed share can make it wrong.

**Hint ladder**
1. For one shared album, which other albums decide whether it is a source?
2. What is the smallest thing you can store so that a move is cheap?
3. Two shared albums lie side by side in the same deep nest. Which part of the work do you do twice?

**Follow-ups**
- Can this person see album `x`? (Walk up from `x`, itself included, until a shared album is met.)
- Access levels such as view and edit, where the highest one applies. (An inner share now matters if it gives more than everything above it, so carry the best level found above.)
- An album that can sit in several albums at once. (Now a graph: search upwards with a visited set. The check for circles becomes a search too.)
- Far more queries than moves, and a huge tree. (Number the albums in preorder, so that the inside of an album is one range of numbers; a move then means renumbering. Ask when that pays.)
