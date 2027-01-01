A row of beads is given as a string `beads`, where each lowercase letter is a colour. You take a stretch of neighbouring beads out of the row and cut it once, which leaves a left piece and a right piece, each with at least one bead.

The cut is **fair** if both pieces show exactly the same set of colours. How often a colour appears does not matter: `abb` and `ba` both show `a` and `b`.

Count the ways to choose a stretch and a cut that is fair. In other words, count the triples `(i, j, k)` with `i <= j < k` for which `beads[i..j]` and `beads[j+1..k]` contain the same set of letters, both ranges including their ends. Two choices at different positions count separately, even if the pieces look the same.

**Example**

```
beads  = "abba"
answer = 2
```

The fair cuts are `b|b` and `ab|ba`. The cut `abb|a` is not fair, because the right piece has no `b`.

**Constraints**

- `1 <= beads.length <= 5 * 10^4`
- `beads` consists of lowercase English letters.
