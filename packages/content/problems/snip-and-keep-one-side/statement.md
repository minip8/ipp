A paper strip has a row of lowercase letters printed on it. You build a word from it in rounds. In each round you

1. cut **any one letter** out of the strip and add it to the **end** of your word, then
2. keep either the piece to the **left** of that letter or the piece to its **right**, and throw the other piece away.

The piece you keep is the strip for the next round. It may be empty, and then you are finished. You have to go on until the strip is empty.

Return the alphabetically **last** word you can build. As in a dictionary, a word comes after another if it has the later letter at the first place where they differ, or if it continues where the other one ends.

**Example**

```
strip = "dbdacb"   ->   "ddcb"
```

| strip | cut | keep | word |
|---|---|---|---|
| `dbdacb` | the first `d` | right | `d` |
| `bdacb` | `d` | right | `dd` |
| `acb` | `c` | right | `ddc` |
| `b` | `b` | nothing is left | `ddcb` |

**Constraints**

- `1 <= strip.length <= 10^5`
- `strip` contains only the letters `a` to `z`
