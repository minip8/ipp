**Approaches**
- Sort each group by date and compare neighbours. Good enough for the first version of the question (no noise), and a fair start. One extra charge between two dates breaks it.
- Expected: group by (merchant, amount, currency) and put the dates of a group in a set. From a date, look up the next date of the chain again and again. This skips noise without any special case.
- Starting from every date is O(n^2) when one long daily chain is walked from each of its dates. Start only where the date one step earlier is missing. Then daily and weekly take O(n) lookups together.
- For monthly, take the dates in order and remember, for each day number 1 to 31, in which month the latest chain for that day broke off. Skip a date in an earlier month than that: the chain already contains it. Keep the day numbers apart: a chain that starts on the 30th does not go on with the 31st, so it must not hide a chain that starts there. A date is looked up by at most four chains (for the 28th to the 31st), so this is O(n) too, after sorting.
- Simpler, and fast enough: skip a date if the same day number of the month before is in the set. Only chains that start on a 29th, 30th or 31st after a shorter month are then walked again, and no chain is longer than 1200 months.

**The month end**
Turn a date into (month number, day). The chain from (m, d) has `min(d, length of month m + k)` in month m + k. The day must come from the first date. Stepping from the date before gives 31 January, 28 February, 28 March, and misses 31 March.

**Common wrong turns**
- "About 30 days apart" for monthly. The gaps are 28 to 31 days.
- Leaving the currency or the amount out of the group, so that two subscriptions at one merchant mix.
- Counting the same date twice, so that three rows on two dates look recurring.
- Sorting amounts as strings: `"2500"` comes before `"900"`.
- Reporting a daily chain of 15 days as weekly as well. Here each group gives one row, so the rule for the best chain has to be applied across the steps.
- Forgetting leap years, or the change from December to January.

The report behind this problem leaves the definition to the candidate. It is worth hiding the exact rules at first and letting the candidate propose what "recurring" means: how many times, how exact, what about noise.

**Hint ladder**
1. Which charges can belong to the same subscription?
2. Given one date and a step, which date comes next? Is it there?
3. Write the next monthly date for 31 January, twice. Where does the day number come from?
4. Which dates are worth starting from?

**Follow-ups**
- The date may be off by a day or two (weekends). Look up every date within the tolerance, and say which one wins. Measured from the expected date, errors do not add up; measured from the last date, a chain can drift.
- The amount may change by a few per cent. It can no longer be part of the key: group by merchant and currency, and compare amounts along the chain. Two subscriptions with close prices may then get mixed.
- Two subscriptions with the same price at one merchant, on the 3rd and on the 17th. Report every chain that is not part of a longer one.
- Which subscriptions have been cancelled? Compare the next expected date with today.
- Charges arrive one at a time. Keep, per group and step, the length of the chain that ends at each date (for monthly, one length per day number of the first date). That works for charges in order of date; a late one can join two chains.
