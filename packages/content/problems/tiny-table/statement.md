Build a small table that is filled cell by cell and can be queried.

- `Table(columns)` creates an empty table with these column names.
- `set(row, column, value)` writes a cell, replacing what was there. The row with id `row` is created if it does not exist. A cell that was never written holds the empty string.
- `select(conditions, orderBy, descending)` returns the ids of the rows that meet **every** condition. With no conditions, that is every row.

A condition is `[column, operator, value]`, where the operator is one of `=`, `!=`, `<` and `>`. `["price", "<", "20"]` keeps the rows whose `price` is less than `20`.

The result is sorted by the column `orderBy`, from large to small if `descending` is `true`. Rows with equal values are sorted by **ascending id** in both directions.

**All values are strings and are compared as strings**, character by character, so `"9"` is greater than `"10"`, and the empty string is less than every other value.

**Example**

```
Table(["city", "team"])
set(7, "city", "oslo")
set(3, "city", "rome")
set(5, "city", "oslo")
set(5, "team", "red")
select([["city", "=", "oslo"]], "team", false)  -> [7, 5]     row 7 has no team: empty comes first
select([], "city", true)                        -> [3, 5, 7]  rows 5 and 7 are equal
set(7, "city", "rome")
select([["city", "=", "oslo"]], "team", false)  -> [5]
```

**Constraints**

- `1 <= columns.length <= 10`; the names are different, and every column used in a call is one of them
- `0 <= row <= 10^9`; values have 0 to 10 characters, each a lowercase letter or a digit
- At most `10^5` calls and `10^4` rows, and at most 5 conditions in a `select`
- Most calls to `select` have an `=` condition that few rows meet. Do not look at every row for those.
