A farm has several water tanks. Now and then somebody reads how many litres are in one of them and writes it down. Tank `i` was read on the dates `dates[i]`, and the reading on `dates[i][j]` was `levels[i][j]` litres.

A date is written as `"month/day"` without leading zeros, such as `"3/9"` or `"11/25"`. All dates are in the same year.

On a day without a reading, the level of a tank is taken to be

- its **last reading before** that day, or
- its **first reading**, if it had not been read yet.

Take every date on which **at least one** tank was read, each date once, from the earliest to the latest. Return the total number of litres in all tanks on each of these dates.

**Example**

```
dates  = [["3/2", "11/5"], ["3/10", "4/1"]]
levels = [[50, 20], [7, 9]]
answer = [57, 57, 59, 29]
```

| date | tank 0 | tank 1 | total |
|---|---|---|---|
| 3/2 | 50 | 7 (first reading) | 57 |
| 3/10 | 50 (from 3/2) | 7 | 57 |
| 4/1 | 50 (from 3/2) | 9 | 59 |
| 11/5 | 20 | 9 (from 4/1) | 29 |

**Constraints**

- `1 <= dates.length == levels.length`, `1 <= dates[i].length == levels[i].length`
- There are at most `10^5` readings in all.
- Every date is a real date and may be `"2/29"`. The dates of one tank are in calendar order, without repeats.
- `0 <= levels[i][j] <= 10^9`
