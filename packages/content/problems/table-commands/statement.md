Run a list of commands against a small set of tables held in memory. Each command is already split into words, and every table stores whole numbers only.

| Command | Meaning |
|---|---|
| `create T c1 c2 ...` | make an empty table `T` with these columns, in this order |
| `insert T v1 v2 ...` | add a row to `T`, one value for each column, in column order |
| `select T` | all rows of `T` |
| `select T where COND` | the rows of `T` that meet the condition |
| `select T where COND and COND and ...` | the rows of `T` that meet **every** condition |

A condition is exactly three words: a column of `T`, one of the operators `=`, `!=`, `<`, `<=`, `>`, `>=`, and a **number**. A number is one or more digits, with an optional `-` in front. Numbers are compared by value, so `007` equals `7`.

**Commands that are not valid**

- A `create` is ignored if the table already exists, if it names no columns, or if it names a column twice.
- An `insert` is ignored if the table does not exist, if there are too many or too few values, or if a value is not a number.
- A `select` gives an **empty list** if the table does not exist, or if anything after the table name does not have exactly the form above.

Return one entry for each `select`, in order: the list of its rows, each row with all of its columns. Rows are in the order in which they were inserted. Two equal rows are both kept.

The words `where` and `and` are special only in their place in a `select`: a table or a column may have such a name.

**Example**

```
create pets age weight
insert pets 3 20
insert pets 9 4
insert pets 5
select pets where age > 2 and weight <= 10   ->  [[9, 4]]
select pets where height > 2                 ->  []
select pets                                  ->  [[3, 20], [9, 4]]
```

The third `insert` is ignored because a value is missing. There is no column `height`. The answer is `[[[9, 4]], [], [[3, 20], [9, 4]]]`.

**Constraints**

- `1 <= commands.length <= 10^4`; each command has 2 to 40 words, and the first is `create`, `insert` or `select`
- Words are not empty and hold only lowercase letters, digits and the characters `- = ! < >`
- A number has at most 9 digits
- If you add up the rows of the table over all `select` commands, the total is at most `10^5`
