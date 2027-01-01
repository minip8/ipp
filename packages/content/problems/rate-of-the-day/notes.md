**Approaches**
- For each sale, look at every rate and keep the latest one that has started. O(sales * rates), too slow.
- Expected: group the rates by currency and sort each group by start. For each sale, binary search its currency's group for the last start that is not after the day. Add `amount * rate` to the day's sum, and round each sum once at the end. O((sales + rates) log).
- Without a binary search: sort sales and rates together by day, with rates before sales on the same day, and keep the current rate of each currency while walking through. This is the better answer if both arrive as sorted streams.

**In SQL**
- As reported, this was a SQL question. `LEAD(start) OVER (PARTITION BY currency ORDER BY start)` gives each rate the day on which it ends. Join each sale to the rate with the same currency, `day >= start` and (`day < end` or `end IS NULL`), then group by day and round the sum.
- An inner join leaves out sales without a rate, as here. A left join would keep them with an empty value, which `SUM` skips. A day with only such sales then shows up with an empty total.

**Common wrong turns**
- Rounding every sale: two sales worth 0.5 cents each are 1 cent together, not 2.
- `start < day` instead of `start <= day`: a rate already holds on its first day.
- Taking the rate **closest** to the day, which may start after it.
- With `BETWEEN start AND end`, where `end` is the next start, a sale on the day of a change counts twice.
- A day where every sale was left out must not appear with a total of 0. A total that was rounded down to 0 must appear.
- 32-bit overflow: one product can be 10^12, and a day's sum 10^17.
- Floating-point sums: exact halves get lost. Keep whole ten-thousandths of a cent and round with `(sum + 5000) / 10000`, rounding down.

**Hint ladder**
1. How do you find the rate for one sale by hand?
2. How would you arrange the rates so that you do not read all of them for every sale?
3. In which unit can you add everything up without any fractions?

**Follow-ups**
- Refunds, as negative amounts. (Decide how half a cent below zero is rounded. Integer division also differs: C++ rounds towards zero and Python rounds down.)
- A rate is corrected later. (Which days change? Only those from its start until the next start, for that currency.)
- Report sales without a rate instead of dropping them silently.
- The sales do not fit in memory. (Sort by day on disk or split by day; the rates are usually small enough to send to every worker.)
