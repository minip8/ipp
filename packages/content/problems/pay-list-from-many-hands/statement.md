A theatre keeps its pay list in one text file, and over the years many people have typed into it, each in their own way. Given the whole file as `text`, answer three questions.

**The file**

- Lines are separated by `\n`. The first line is the header with the column names, and every other line is a row.
- If the header contains a tab, cells are separated by tabs in the whole file, otherwise by commas. There is no quoting. Spaces around a cell or a column name are not part of it.
- The columns `id`, `start` and `salary` each occur once, in any order and in upper or lower case. There may be other columns, which do not matter.

**The cells**

- `id`: 1 to 9 digits, read as a number, so `007` is the same id as `7`.
- `salary`: 1 to 9 digits, which may be followed by a point and exactly two more digits. Before the number there may be one of the marks `$`, `EUR` or `GBP`, written exactly like this, with or without spaces after it. The mark is ignored, and nothing is converted.
- `start`: the first day at work, a real date with a year from 1900 to 2099, in one of these forms:

| form | examples |
|---|---|
| year-month-day, always 4, 2 and 2 digits | `2019-04-01` |
| day/month/year, with 1 or 2 digits for day and month | `01/04/2019`, `1/4/2019` |
| month/day/year, with 1 or 2 digits for day and month | `4/25/2019` |
| day, month name, year, with 1 or 2 digits for the day and one space between the parts | `1 Apr 2019`, `01 Apr 2019` |

A date with slashes is read as day/month/year if that gives a real date, and only otherwise as month/day/year. Month names are the first three letters of the English name, in upper or lower case.

**Which rows count**

Skip a row if it does not have as many cells as the header, or if its `id`, `start` or `salary` does not follow the rules above. This includes blank lines. If several of the remaining rows have the same id, only the **last** of them counts.

**The answer**

Return three numbers:

1. how many people earn **more than** `limit`,
2. the id of the person who started **first**,
3. the id of the person with the **second-highest** salary. Equal salaries count as one: for 50, 50 and 40 the second-highest is 40.

If several people fit question 2 or 3, give the smallest id. If nobody fits, give `-1`.

**Example**

```
ID, Name, Start, Salary
7, Ana, 2019-04-01, $31000
12, Bo, 05/03/2018, 24000.50

7, Ana, 1 Apr 2019, EUR 28500
15, Cleo, 03/25/2018, 45000
9, Dov, soon, 90000
```

With `limit = 30000` the answer is `[1, 12, 7]`. The second row of Ana replaces the first, and the row of Dov has no valid date. Only Cleo earns more than 30000. Bo started on 5 March 2018 and Cleo on 25 March 2018. The second-highest salary is the 28500 of Ana.

**Constraints**

- `1 <= text.length <= 2 * 10^5`
- `text` has only printable ASCII characters, tabs and `\n`. If the header has no tab, there is no tab in the file.
- `0 <= limit <= 10^9`
