Mostly a test of reading a long rule book and turning it into small functions. The one real idea is that the order of the loaves never changes.

**Approaches**
- Plain lists, a scan for the freshest or the stalest loaf, and a pass over all loaves at the start of each call to drop those that are gone. Right, and a good first version. Every move costs O(size of a shelf). The tests are too small to reject it, so ask for the cost.
- Expected: sort by the time `t + keep` at which a loaf turns stale, then by id. This key is fixed when the loaf is shelved. As time goes by, only the border between fresh and stale moves through the order. So each shelf needs an ordered set (in Python two heaps with lazy deletion) that gives the freshest and the stalest loaf.
- Two more things per call: loaves that turned stale and loaves that are gone since the last call. Keep two queues ordered by time, or one heap of events. Turning stale lowers the shelf's count of fresh loaves by one; being gone takes the loaf off its shelf.

**Cost**
A sale moves at most one loaf per shelf, so O(shelves * log n). Tidying up looks expensive but is paid for in advance: each swap brings a fresh loaf one shelf forward, and nothing ever moves a fresh loaf back. So there are at most `shelves - 1` swaps per loaf ever shelved.

Tidying up always ends: with fewer than half fresh, the stalest loaf of the shelf is stale, so each swap adds one fresh loaf to the shelf.

**How it is built up in an interview**
1. `shelve`, and `sell` from the first shelf only.
2. Filling the gaps from behind.
3. Stale and gone loaves.
4. Tidying up.

**Common wrong turns**
- "Fewer than half" with rounding. Use `2 * fresh < loaves`, where `loaves` is what is on the shelf now, not its room. One of two is enough.
- Using the time left as the key and recomputing it, or treating all stale loaves as equal with zero time left.
- Assuming that only the last shelf can have room. Gone loaves leave places anywhere, and a shelf in the middle can be empty while the ones behind it are not.
- Closing the places of gone loaves. Only a sale pulls loaves forward.
- Tidying up again between two loaves of one `sell`.
- Not dropping gone loaves in `shelve`: their places and ids must be free there too.
- The ends of the ranges: at exactly `t + keep` a loaf is stale, at exactly `t + 2 * keep` it is gone.
- Lazy deletion keyed by id. An id can come back with another `keep`, and an old heap entry then looks valid. Number the loaves.
- 32-bit overflow: `t + 2 * keep` reaches 3 * 10^9.

**Hint ladder**
1. Write `sell` for one loaf with plain lists. Which questions do you ask about a shelf?
2. Two loaves, one fresher than the other. Can that change later?
3. What changes on a shelf when time passes and nobody calls anything? When do you need to know?

**Follow-ups**
- Return where a loaf is, by id. (A map from id to shelf, updated on every move. The C++ solution has it.)
- A customer wants only fresh loaves. (Sell while the first shelf's freshest loaf is fresh. Decide what happens if only a shelf further back has a fresh one.)
- How would you test this? (Against the plain-list version on many short random runs with few shelves, few ids and short times, so that ties, returning ids and empty middle shelves come up. Also check after each call that no shelf is over its room and that no id is there twice.)
- Several sellers at once. (A sale can touch every shelf, so start with one lock for everything. Locks per shelf are possible, always taken from front to back, but a sale would hold nearly all of them anyway.)
