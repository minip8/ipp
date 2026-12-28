**Approaches**
- Scan all rows for every `select`, test the conditions, sort what is left: right, and the version to write first.
- Expected: also keep an index `(column, value) -> set of row ids`, corrected on every overwrite. For a `select` with `=` conditions, start from the smallest matching set and test the other conditions on those rows only. Without one, scan.
- Sort by `(value, id)`. For descending order, sort by id first and then stably by value in reverse, or write the comparison out.

**How it is built up in an interview**
1. Insert and select everything.
2. One condition, then several joined by "and".
3. Ordering, with missing cells and ties.
4. More operators, then an index.

**Common wrong turns**
- Reversing an ascending result for descending order: this also reverses the ids of equal rows.
- Not removing the row from the index entry of its old value on overwrite.
- An unwritten cell is `""`, so `team = ""` and `team != "red"` match it. An index that only knows written cells misses these rows; add every new row under `""` for each column, or scan when the value is empty.
- In Python, `defaultdict` lookups in `select` that fill the index with empty sets.
- Comparing numbers as numbers. Ask the candidate how they would add column types.

**Hint ladder**
1. Write it with a scan. Which part of `select` is slow when only three rows match?
2. What could you keep up to date in `set` so that an `=` condition finds its rows at once?
3. A cell changes from "oslo" to "rome". What must change besides the cell?

**Follow-ups**
- Column types, `<=`, `or`, several ordering columns, a limit.
- An index for `<` and `>`: a sorted structure per column.
- Deleting rows and columns.
- Parse the same queries from text such as `SELECT id WHERE city = 'oslo' ORDER BY team`.
