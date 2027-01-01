**Approaches**
- Compare every pair and join them with union-find: O(n^2), too slow for 10^5 taps.
- Expected: sort by (band, stall, cents, time). Equal keys are now next to each other in order of time, so a row starts a new purchase if its key differs from the row before or if it is more than 60 seconds after it. Sort the result once more by time. O(n log n).
- The same with a hash map from key to a list of times, each sorted. Or sort everything by time first and keep the latest tap per key: then the purchases already come out in order of time, and only ties need care.

**Common wrong turns**
- Measuring the 60 seconds from the **first** tap of the purchase instead of the one just before. The statement says that it carries over.
- Measuring from the last row written to the answer, which is the same mistake in another form.
- Processing the log in the given order, as if it were sorted.
- Leaving the amount or the stall out of the key, or building a text key without a separator, so that `1, 23` and `12, 3` become the same.
- Returning the rows in the order of the first sort instead of by time.

**Hint ladder**
1. Which taps can belong together at all?
2. For one band, stall and amount, in what order would you like to see the times?
3. In that order, which single earlier tap decides whether this one starts a new purchase?

**Follow-ups**
- The taps arrive live, in order of time. Keep the latest time per key and throw away keys that are more than 60 seconds old. A purchase can be reported as new at its first tap, but its final number of taps is known only 60 seconds after the last one.
- Taps can arrive late. One late tap can join two purchases that were already reported: how do you correct them?
- Why is chaining risky with real money? Somebody who buys the same coffee every 50 seconds pays once. Ask what the candidate would use instead, such as a fixed window from the first tap, or an id that the reader makes for each purchase and repeats on every retry.
- The log does not fit in memory: split it by a hash of the key, so that taps that can belong together land in the same file.
