This is a volume-weighted average price (VWAP) per symbol. One report builds it up in steps, starting with a window fixed in the constructor; the other has no window and adds the rule about stale numbers.

**Approaches**
- Keep all sales of a fish and add up those in the window on each query: right, O(sales) per query.
- Fixed window only: a queue of sales with two running sums, money and kilos. Old sales leave from the front. This fails here, because a later query may want a sale that an earlier, shorter window would have thrown away.
- Expected: per fish the last number used, a list of times and two lists of prefix sums, money and kilos. The times are in order, so binary search finds the first sale with a time greater than `time - window`; two subtractions give both totals. O(1) per sale, O(log sales) per query.

**Common wrong turns**
- Averaging the prices without the kilos, or averaging averages.
- Counting a sale that is exactly `window` seconds old.
- Storing the number of an ignored message, which would let it move backwards.
- One last number for all fish together.
- Keeping a running average as a float and updating it: the error grows. Add up whole cents and divide once, at the end.
- 32-bit overflow. One sale can be worth 10^10 cents, and all of them together 10^15.
- Several sales at the same time: the search must find the boundary, not just any sale with a matching time.

**Hint ladder**
1. Which two totals do you need to answer a query?
2. What if the window were always the last 60 seconds? What breaks when each query chooses?
3. In what order do the sales of one fish arrive?
4. Can you get the total of the last few sales without adding them up?

**Follow-ups**
- *Several threads read while one writes, and different fish must not block each other.* One lock per fish, held while a sale is added to all its lists or a query reads them. Adding a new fish changes the shared map, so that needs protection too, and two threads must not both create the same fish.
- *Does Python's global interpreter lock make this safe?* No. It protects single steps of the interpreter, not a check of the number followed by several appends. Another thread can see the new time without the new sums.
- *Memory grows for ever.* If there is a longest allowed window, drop sales older than that from the front now and then. The differences of prefix sums stay right.
- *Sales can arrive late, with an earlier time than the one before.* Inserting in the middle changes all later prefix sums. If times can be grouped into slots, a Fenwick tree over the slots works; otherwise a balanced tree that keeps the sums of its subtrees.
- *A sale is corrected or cancelled.* With prefix sums every later entry changes; a Fenwick tree over the sales makes it O(log sales).
