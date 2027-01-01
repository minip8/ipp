Four people share a flat and one bank account. They want to know which charges keep coming back.

`charges[i] = [date, merchant, amount, currency]` is one charge, in **no particular order**. All four are strings: the date is `YYYY-MM-DD` and the amount is a whole number of cents.

Look at the charges with the same merchant, the same amount **and** the same currency. A **chain** is a list of their dates with one fixed step:

- `daily`: each date is one day after the one before.
- `weekly`: each date is seven days after the one before.
- `monthly`: the dates are in months that follow each other, all on the day of the month of the **first** date. In a month that is too short for that day, the date is the last day of the month. So from 31 January the chain goes on with 28 February (29 in a leap year), 31 March, 30 April.

A chain may skip over other charges between its dates, and the same charge listed twice on one day counts once. A chain that starts on 28 February goes on with 28 March, not 31 March.

A merchant, amount and currency with a chain of **at least three** dates is recurring. Report its chain with the most dates. If several have the most, take `daily` before `weekly` before `monthly`, then the earliest first date.

Return one row `[merchant, amount, currency, step, first date, number of dates]` for everything recurring, all as strings, sorted by merchant, then by amount **as a number**, then by currency. Merchants and currencies are compared by character code.

**Example**

```
charges = [["2026-03-31", "gym", "2500", "EUR"],
           ["2026-01-31", "gym", "2500", "EUR"],
           ["2026-02-10", "gym", "2500", "EUR"],
           ["2026-02-28", "gym", "2500", "EUR"],
           ["2026-02-28", "gym", "900", "EUR"],
           ["2026-03-28", "gym", "900", "EUR"],
           ["2026-03-02", "baker", "320", "EUR"],
           ["2026-03-16", "baker", "320", "EUR"],
           ["2026-03-09", "baker", "320", "EUR"]]
answer  = [["baker", "320", "EUR", "weekly", "2026-03-02", "3"],
           ["gym", "2500", "EUR", "monthly", "2026-01-31", "3"]]
```

The charge of 2500 on 10 February is a one-off at the same merchant. The gym's 900 came only twice.

**Constraints**

- `0 <= charges.length <= 10^4`
- Every date is a real date from `2000-01-01` to `2099-12-31`
- A merchant has 1 to 20 characters, lowercase letters and `-`. A currency is three uppercase letters.
- `1 <= amount <= 10^9`, without leading zeros
