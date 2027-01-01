**Approaches**
- For every question, go through all rows, keep those of the pilot in the range, and add up minutes and kilos per balloon. Right, and a good first answer, but O(rows) per question.
- Expected: parse once. Group the rows by pilot and balloon, sort each group by date, and keep running totals of minutes and of kilos. A question does two binary searches per balloon of the pilot and subtracts: O(balloons * log rows), after O(rows log rows) to build.

Dates in the form `YYYY-MM-DD` sort correctly as plain strings, so no date library is needed.

**The trap**
The value is total minutes over total kilos, not the average of the ratios of the rows. In the example heron has 60/20 = 3 and 50/25 = 2. Their average is 2.5, but 110/45 is 2.44: the larger refill counts for more. If a candidate averages, ask about one refill of 1 kilo and one of 1000.

**Common wrong turns**
- Averaging ratios, or keeping running totals of ratios.
- Grouping by balloon only. Two pilots share a balloon, and their rows must stay apart.
- Binary search with the wrong side: the first index with date `>= first`, and the first with date `> last`. Several rows can share a date.
- Relying on the order of the file.
- Listing a balloon that has no row in the range, which also divides by zero.
- Rounding down a floating-point product: `29 / 100 * 100` comes out just below 29. Use whole numbers: `100 * minutes / kilos`.

**Hint ladder**
1. A balloon got two refills of very different size. How much should each count?
2. Write the version that reads all rows. Which work is repeated from one question to the next?
3. If the rows of one pilot and balloon are sorted by date, what do the rows of a range look like?
4. What could you store per row so that the total of a whole stretch takes one subtraction?

**Follow-ups**
- New rows arrive while questions are asked. (Usually the date is the latest, so append to the running totals. For late rows, a Fenwick tree over the dates if these are known in advance, or a balanced tree with sums.)
- The real file has a header, blank lines, missing fields and decimals. What do you reject, and how do you report it?
- A refill does not fill the cylinder completely. Which question can still be answered? (Over a stretch between two full refills the totals are right. A single row says nothing exact.)
- The first refill in the range covers flights before `first`. Does that matter? (A little at the edge. To split it you would need the dates of the flights.)
- Do it in SQL or pandas: filter, group by balloon, `sum(minutes) / sum(kilos)`.
