**What is asked for**
No trick: careful reading of the rules and code that stays readable. A good shape is one small function per cell type that returns a value or "not valid", one function that turns the text into a map from id to person, and three short questions on that map. O(length of the text), plus nothing worse than a sort for the questions.

**Points to look for**
- Column positions come from the header, not from a guess.
- The separator is decided once, from the header. In a file with tabs, a comma is an ordinary character.
- A bad row is skipped **before** it can replace an earlier good row with the same id.
- Money in whole cents. `30000` and `30000.00` are then equal, and no floating point is needed.
- Dates become something that compares correctly, such as `(year, month, day)`.
- The second-highest salary is taken over distinct values.

**Common wrong turns**
- Trying month/day first, or deciding by "is the first number above 12" and forgetting that the date must also be real: `30/02/2020` and `31/04/2020` are valid in neither reading.
- Leap years: 1900 is not one, 2000 is.
- A library date parser that accepts too much, such as `2019-4-1`, or a number parser that accepts `-5`, `1e5` or `1_000`.
- Splitting with a function that drops empty cells at the end of a line, which changes the number of cells.
- `31,500` in a file with commas is two cells, so the row has too many. In a file with tabs it is one malformed salary.
- Updating "highest" and "first to start" while reading. A later row can replace the person who held the record.

**Hint ladder**
1. Which parts can you write and test without looking at the rest of the file?
2. What does your date function return when the text is not a date?
3. Two rows have the same id. When exactly is the first one forgotten?

**Follow-ups**
- The file is too big for memory. (Read it line by line. The map needs memory per person, not per row.)
- Report the skipped rows with line number and reason instead of dropping them silently.
- How would you find out whether a file means day/month or month/day? (Look at all its dates: one with a second number above 12 settles it if everybody wrote the same way. Here they did not, so ask the owner of the file.)
- The marks should mean something. (Exchange rates of which day? Keep the currency with the amount, and convert in one place.)
- Which tests would you write first?
