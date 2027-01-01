**Approaches**
- Add up every dinner for each question: 10^4 additions per question, 5 * 10^7 in all.
- Keep a total per dinner, and for each ingredient the dinners that use it. A change then touches at most 20 totals, but a question still looks at all 5000.
- Expected: also keep the totals in sorted order. A change takes the old total of each dinner concerned out and puts the new one in; a question is one binary search. In a plain sorted array, taking out and putting in moves up to 5000 numbers, which is one fast memory move and fine at this size.
- For many more dinners: a balanced tree that knows the size of its subtrees, or a Fenwick tree over the totals. The possible totals are not known in advance, so the Fenwick tree needs all calls up front (to collect the totals that will occur) or a fixed range of totals.

**The same thing on a trading desk**
Ingredients are stocks, dinners are funds or baskets with fixed contents, and the change is a tick. One tick should cost only the baskets that hold the stock. Good candidates see this and ask how often ticks and questions come.

**Common wrong turns**
- Searching all dinners for the ingredient at every change, instead of preparing the lists once.
- An ingredient listed twice in one dinner: the change counts twice. Store how many portions, or let the dinner stand twice in the ingredient's list and apply the change twice.
- Adding the new price instead of the difference, or forgetting to store the new price, so that the second change of the same ingredient is wrong.
- Removing all copies of a total from the sorted array (or a set) when several dinners cost the same.
- `bisect_left` in the question: a dinner that costs exactly the budget fits.
- `std::distance` on a `std::multiset` to get the count. It walks through the elements, so the question is linear again.

**Hint ladder**
1. A price changes. Which dinners get a new total, and how do you find them without looking at the others?
2. By how much does each of these totals change?
3. The question asks how many numbers are at most x. In which order would you like the numbers to be?
4. One total changes. What does it cost to keep that order?

**Follow-ups**
- Changes far more often than questions: update only the totals, mark the order as out of date, and sort again or simply scan when a question comes.
- Questions far more often than changes: the sorted array is the best there is. Many questions at once can be sorted and answered in one pass.
- One ingredient is in almost every dinner. Each change moves nearly all totals; rebuilding the sorted array once is then cheaper than thousands of single moves.
- Dinners are added and dropped while the class is running.
- Changes come from one thread and questions from others. Talk about a lock, or about publishing a finished snapshot of the sorted totals.
