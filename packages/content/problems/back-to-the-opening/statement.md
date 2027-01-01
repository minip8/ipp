A tune is written as a string `tune`, one lowercase letter per note. A listener who joins late, at note `i`, compares what they hear with the opening of the tune: note `i` with note `0`, note `i + 1` with note `1`, and so on. They stop at the first note that differs, or when the tune ends.

The **echo** of position `i` is the number of notes that agree before they stop. The echo of position `0` is the length of the whole tune.

Return the sum of the echoes of all positions.

**Example**

```
tune   = "dadadum"
answer = 11
```

| joins at | hears | echo |
|---|---|---|
| 0 | `dadadum` | 7 |
| 1 | `adadum` | 0 |
| 2 | `dadum` | 3 |
| 3 | `adum` | 0 |
| 4 | `dum` | 1 |
| 5 | `um` | 0 |
| 6 | `m` | 0 |

**Constraints**

- `1 <= tune.length <= 10^5`
- `tune` consists of lowercase English letters.
