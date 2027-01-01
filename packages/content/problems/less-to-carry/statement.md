A small database answers a question by running a **plan**: a tree whose nodes read, drop and combine rows. Many plans give the same result, but some of them carry far more data up the tree than others. Rewrite a given plan so that it carries as little as possible.

`tables[i]` is a table name followed by its columns. No column name appears twice, not even in two tables.

`plan` lists the nodes of the tree, one per line. Each node comes before what is below it, and for a join everything on its left side comes before everything on its right side.

| line | below it | rows it gives |
|---|---|---|
| `scan T` | nothing | all rows of table `T`, with all its columns |
| `filter C and C and …` | one node | the rows for which every condition `C` holds |
| `project c1 c2 …` | one node | all rows, but only these columns |
| `join a b` | two nodes | every left row together with every right row where column `a` of the left equals column `b` of the right; all columns of both are kept |

A condition is three words: a column, one of `=`, `!=`, `<`, `<=`, `>`, `>=`, and then another column or a whole number.

Return the new plan in the same form. It has the same joins, projects and scans in the same places in the tree, with these differences:

- **Filters.** Every condition is checked at the lowest node of the tree that has all the columns the condition uses. This is always a scan or a join. The conditions for one node are in **one** `filter` line directly above that node, in the order in which they appear in the given plan (from top to bottom, and from left to right within a line). There are no other filters. Equal conditions are all kept, and no new ones are made up.
- **Columns.** A scan now names the columns it reads: `scan T c1 c2 …`. Every scan and every project keeps only the columns that are needed above it **in the new plan**. A column is needed if it is in the result of the whole plan, or if a filter or a join higher up uses it. Scans list their columns in the order of `tables`, and projects in the order of the given line.

The result of the whole plan must stay the same, with the same columns in the same order.

**Example**

```
tables = ["visits guest gate day fee", "passes holder bought level colour"]
plan   = ["project level fee",
          "filter fee > 20 and day >= bought and level = 3",
          "join guest holder",
          "scan visits",
          "scan passes"]

answer = ["project level fee",
          "filter day >= bought",
          "join guest holder",
          "filter fee > 20",
          "scan visits guest day fee",
          "filter level = 3",
          "scan passes holder bought level"]
```

Only `day >= bought` uses columns from both sides, so it has to stay above the join. Nobody needs `gate` and `colour`.

**Constraints**

- `1 <= tables.length <= 200`, at most `1000` columns in total; a table has at least one column
- `1 <= plan.length <= 1000`, at most `1000` conditions in total, and no node is more than `200` levels below the top
- The plan is valid: every line uses only columns that exist at that point, and `project` names no column twice. Each table is scanned at most once.
- Names consist of 1 to 10 lowercase letters, and none of them is `and`. Numbers are between `0` and `10^9`. Words are separated by single spaces.
