The starter code contains a small library, `Query`. Read it first: part of the task is to find out how it behaves. Then extend it, and use it to answer two questions.

A query describes what to do with the rows of a table. A row is a list of whole numbers. `where(test)` and `select(change)` add a step. `mapping(keyOf, valueOf)` and `fold(start, step)` run the query.

**Add to `Query`**

- `limit(n)` adds a step that lets the first `n` rows that reach it pass, and no others. Like the other steps it returns a new query, leaves the old one as it was and runs nothing. It can stand anywhere among the steps and be used more than once.
  A run must **stop early**: as soon as `n` rows have passed a `limit(n)`, the last of them goes through the steps behind it, and then the run ends. It reads no further row of the table and calls no further function. If any `limit` of the query is `0`, the run reads no row at all.
- `group(keyOf, valueOf)` runs the query. It returns a map from each key to the list of the values of all rows with this key, in the order of the rows.

**Answer with queries**

A row of an order table is `[order, customer, amount, cancelled]`. `cancelled` is `1` or `0`.

- `totals(orders)` returns a map from each customer to the sum of the amounts of their orders that are not cancelled. A customer without such an order is not in the map.
- `cancelled(orders, n)` returns the numbers of the first `n` cancelled orders, in the order of the rows. It reads no more rows than it needs.

`orders` is itself a query, and may already have steps.

A table can be far larger than memory, and every pass over it is slow. Each call of `group`, `totals` or `cancelled` may run **one** query, **once**.

**How the tests call it**

The table consists of the given `rows`, repeated `times` times. It is made while it is read. Queries have numbers. Query `0` is the whole table, without steps.

| test operation | what it does |
|---|---|
| `step(id, text)` | adds a step to query `id` and returns the number of the new query: 1, 2, 3, ... |
| `rows(id)` | the rows that come out of the query, collected with `fold` |
| `group(id, keyColumn, valueColumn)` | your `group`, as lists `[key, value, value, ...]`, smallest key first |
| `totals(id)` | your `totals`, as pairs `[customer, sum]`, smallest customer first |
| `cancelled(id, n)` | your `cancelled` |
| `work()` | `[passes, read, calls]` since the last `work()`: how many passes asked the table for a row, how many rows were read, and how often the functions given to `where` and `select` in `step` were called |

The `text` of a step is `"where 2 > 50"` (column 2 is greater than 50; also `<` and `=`), `"select 1 0"` (a new row from columns 1 and 0) or `"limit 3"`. Columns are numbered from 0.

**Example**

```
rows = [[1, 7, 30, 0], [2, 8, 90, 1], [3, 7, 60, 0], [4, 8, 10, 0]], times = 1

step(0, "where 2 > 20")  -> 1
step(1, "limit 2")       -> 2
work()                   -> [0, 0, 0]
rows(2)                  -> [[1, 7, 30, 0], [2, 8, 90, 1]]
work()                   -> [1, 2, 2]       the run ended after the second row
group(1, 1, 0)           -> [[7, 1, 3], [8, 2]]
totals(0)                -> [[7, 90], [8, 10]]
cancelled(0, 1)          -> [2]
```

**Constraints**

- `1 <= rows.length <= 5000`, `1 <= times <= 10^9`. A run never has to read more than `10^5` rows.
- All rows of a table have the same length, 1 to 6, and numbers between `-10^9` and `10^9`. `totals` and `cancelled` are only called on queries whose rows have four columns.
- `0 <= n <= 10^9`. At most 100 operations and 20 steps in a query.
