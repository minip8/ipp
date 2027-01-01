**Approaches**
- Read the whole feed into a list and give each reader a position. Simple, and a fair first version, but it pulls everything at once, never lets go, and hangs on an endless feed.
- One queue per reader: a pull appends the value to all the other queues. Lazy and lets go in time, but each pull costs O(n). Good to mention, too slow for 1000 readers.
- Expected, linked list: the readers share a list that always ends in one **empty** node. A reader points at the node it will read next. If that node is empty, fill it from the feed and attach a new empty node. Then take its value and step on. Nobody has to delete anything: a node that no reader can reach any more is freed by the garbage collector or the shared pointers.
- Also good: a shared queue in which each value has a count of the readers that still need it, and the number of values already dropped. Each reader keeps how many it has read. When the count at the front reaches 0, drop it. The C++ solution does this.

**Why the counted queue only needs to look at the front**
Every reader reads in order, so a value is never finished before the one in front of it.

**How it is built up in an interview**
1. The list version. Ask what happens with a feed that never ends.
2. Pull late, with one shared buffer.
3. When can a value be thrown away? Ask who would hold it in the candidate's design.

**Common wrong turns**
- A reader that points at the node it read **last**. It is easy to write, but the last value read stays alive until the slowest reader moves on.
- Keeping the head of the list in the shared object, which keeps every node alive.
- Taking the minimum over all readers' positions after each read: O(n) per read.
- Asking the feed again after it has finished. A real one may block or fail.
- Using a special value for "nothing here yet" that could also be in the feed.
- In C++, a list of smart pointers with a long tail held by one reader: freeing it recurses once per node and can overflow the stack.
- Python's `itertools.tee` has the right idea but stores values in blocks, and a block is freed as a whole.

**Hint ladder**
1. Which reader decides whether the feed must be asked?
2. Which reader decides whether a value can go?
3. Can you arrange things so that no code has to find the slowest reader?
4. What should a reader point at when it has read everything that was pulled so far?

**Follow-ups**
- Several threads? Two readers at the same empty node must not both ask the feed: take a lock, look again whether the node is empty, then pull. Reading a filled node needs no lock in Python; in C++ the "filled" mark must be atomic.
- While one thread waits for a slow feed, can the others go on? Yes, if only readers at the empty node take the lock.
- One reader stops and never reads again, and the buffer grows without limit. Let readers be closed (the linked list needs nothing more than dropping the reader; the counted queue must lower the counts of all values it has not read), or bound the buffer and make the fast readers wait.
- Add a reader later. With the linked list, copy an existing reader: it starts from there. In the counted queue, raise the counts from that position on.
- The feed raises an error in the middle. Decide whether only the reader that asked sees it, or all of them; for the second, store the error in the node as if it were a value.
