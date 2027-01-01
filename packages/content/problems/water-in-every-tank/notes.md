**Approaches**
- For every date and every tank, search the tank's readings: right, and the version to write first if the candidate is stuck.
- One pointer per tank that moves forward with the dates: O(tanks · dates + readings). With at most 366 different dates that is about 4 · 10^7 steps at the limits, which C++ survives. Ask what happens with years of data or readings by the second.
- Expected: look at what **changes**. Before the first date every tank stands at its first reading, so start from the sum of the first readings. Each later reading adds `new - previous` to the total on its date. Collect these changes per date, sort the dates and keep a running sum. O(readings + d log d) for `d` different dates.

**Why the first reading needs no special case**
A tank's level is its first reading both before and on the day of that reading, so nothing changes on that day. The date must still appear in the answer, with a change of 0.

**Common wrong turns**
- Sorting the dates as text: `"11/5"` comes before `"3/2"`, and `"3/10"` before `"3/2"`. Compare (month, day) as numbers.
- Leaving out a date on which only first readings were taken, because no change was stored for it.
- Counting a tank as empty before its first reading.
- Skipping a date because its total is the same as the one before.
- 32-bit overflow: the total can reach 10^14.

**Hint ladder**
1. Work out the total for two neighbouring dates by hand. How much of the work did you do twice?
2. By how much does one reading change the total?
3. What is the total before anything has changed?

**Follow-ups**
- The readings come as one unsorted list of (tank, date, litres). (Group them by tank and sort each group, or sort everything by date and keep the latest level of each tank in a map. The first readings must be known before the first total.)
- Readings arrive live, in date order, and the total is asked for at any time. (Keep each tank's level and the running total. A tank that has not been read yet cannot be counted by its first reading, so agree on another rule.)
- A late reading is entered for an old date. (It changes the totals from that date until the tank's next reading, and all earlier totals too if it is now the tank's first. With a Fenwick tree over the dates, each such change and each question for a total is O(log d).)
- Draw a straight line between readings instead of keeping the last one. (Collect the changes of the slope per date. A running sum of them gives the slope, and the total grows by slope times days up to the next date. Slopes are fractions, so agree on the rounding.)
- Dates from several years: the key needs the year too.
