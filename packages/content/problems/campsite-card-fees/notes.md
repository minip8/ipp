**Approaches**
- Expected: read `rates` into a map keyed by `(country, method)` and `currencies` into a map, then go through the payments once. For a `stay`, try the four keys in order and compute `amount * rate * points / 10^8 + fixed` in whole numbers: `(amount * rate * points + 5 * 10^7) / 10^8` rounds half up. O(payments + rates), plus the sort.
- Searching the list of rates for every payment gives the right answer but does up to 10^7 comparisons, and the order of the four rules is easy to get wrong in one loop.

**How it is built up in an interview**
1. One currency and a rate per method. Fees per camp, with the lost disputes and the events that cost nothing.
2. Rates by country and method with the fallback, and the conversion.
3. Talk: what to do with broken rows.

Look for a small function per concern (parse, find the rate, fee of one row) so that part 2 does not rewrite part 1.

**Common wrong turns**
- Rounding the total instead of each payment: two fees of 1.5 cents are 2 + 2, not 3.
- Rounding the converted amount and then the fee. 149 cents at a rate of 10050 are 149.745 home cents; 1% of that is 1.49745 and gives 1, but 1% of the rounded 150 is 1.5 and gives 2.
- Binary floats: `1.005 * 100` is a little less than 100.5. Python's `round` also sends halves to the even neighbour, so `round(2.5)` is 2.
- Only adding a camp when it owes something: camps with 0 are missing from the answer.
- Swapping rules 2 and 3.
- 32-bit overflow in C++: `amount * rate * points` reaches 10^16, and a camp's total about 10^12.

**Hint ladder**
1. What is the fee of a single row? Write that first.
2. How would you look up a rate if there were no `*`? What do you try next if it is missing?
3. Which whole number do you get if you put off every division to the end?

**Follow-ups**
- Broken rows: too few fields, an amount that is not a number, an unknown event or currency. (Do not drop them silently: collect them with the line number and the reason, and let the caller decide if the run may go on. An unknown event must not count as free.)
- Columns in another order, or new ones added. (Read the header and look fields up by name.)
- Quoted fields with commas in them. (Use a CSV library; splitting at commas is no longer right.)
- Rates change over time. (Give each row a start date and use the one valid on the day of the payment, so that an old month can be computed again with the same result.)
- The file does not fit in memory. (Read it line by line: only the tables and one total per camp are kept.)
