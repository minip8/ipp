A lighthouse keeper's diary has been typed in, one string per line. Write its search function.

A line **matches** if `text` occurs somewhere in it, as one unbroken piece. Three switches change the search, and any of them can be on together:

- `anyCase`: a capital letter and its small letter count as the same.
- `wholeLine`: the line matches only if all of it is `text`, with nothing before or after.
- `leaveOut`: return the lines that do **not** match, instead of those that do.

Every character of `text` stands for itself. There are no wildcards, and spaces count like any other character. An empty `text` occurs in every line.

Return the chosen lines exactly as they are in the diary, in the same order.

**Example**

```
lines = ["Fog at dawn", "Lamp lit", "fog", "Two boats, no fog", "Lamp out"]
text  = "fog"
```

| switches that are on | answer |
|---|---|
| none | `["fog", "Two boats, no fog"]` |
| `anyCase` | `["Fog at dawn", "fog", "Two boats, no fog"]` |
| `anyCase`, `wholeLine` | `["fog"]` |
| `anyCase`, `leaveOut` | `["Lamp lit", "Lamp out"]` |

**Constraints**

- `1 <= lines.length <= 10^4`
- Each line and `text` have 0 to 1000 characters, and all lines together have at most `10^6`.
- All characters are printable ASCII, from the space to `~`.
