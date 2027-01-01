**Approaches**
- Step from pay day to pay day until one is late enough: right, but up to 2 * 10^9 steps for a single sale.
- Expected: compute the pay day, group the sales by `(pay day, artist)`, sort the groups, write the lines. With `cleared = day + hold`:
  - if `cleared < first`, the pay day is `first`;
  - otherwise it is `first + ((cleared - first) / every + 1) * every`, with the division rounded down.

  O(sales log sales).

**How it is built up in an interview**
1. One interval for everybody.
2. Every artist has a first pay day and an interval.
3. The hold. It only moves the day on which a sale counts, so one line should change.

**Common wrong turns**
- Rounding the division up. That gives `cleared` itself when it is a pay day, but the pay day has to be later.
- Using the formula when `cleared < first`. The result can be a day before `first`, or in C++, where the division rounds towards zero, also `first + every`.
- Adding the hold to the pay day instead of to the day of the sale.
- Sorting the finished lines as text, which puts day 12 before day 5.
- Floating-point money, and losing the zero in `3.05`. Keep cents, and write `cents / 100`, a point, and `cents % 100` with two digits.
- 32-bit overflow: a pay day can lie near 3 * 10^9, and a sum can reach 10^11 cents.

**Hint ladder**
1. Take one sale. On which day could it be paid at the earliest?
2. How many whole intervals lie between `first` and that day?
3. What identifies one line of the result?

**Follow-ups**
- Sales arrive one at a time, in order of day, and each payment is written on its day. (Keep the open group of each pay day and artist, and a heap of pay days. When the clock reaches a pay day, write its groups. With a hold, one artist can have several open groups.)
- An artist changes the interval while sales are open. (Decide which sales follow the new calendar. Simple and easy to explain: a sale keeps the pay day it was given. Store that day with the sale, and give each calendar a day from which it is valid.)
- Refunds make the sum of a line negative. (Do not pay a negative amount: carry it over to the artist's next pay day, and show the carried amount on that line. Note that `-5 / 100` and `-5 % 100` do not give `-0.05`, so write the sign first.)
- Pay days that fall on a weekend move to the next working day. (Group by the day after moving: two pay days can then fall together.)
