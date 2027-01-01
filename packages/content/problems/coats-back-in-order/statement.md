A theatre cloakroom has a row of hooks with one coat on each. `tickets[i]` is the ticket number on the coat at hook `i`. Coats of one group have the same number.

After the show starts, the attendant re-hangs the coats so that the ticket numbers never decrease from the first hook to the last. Every coat ends up on exactly one hook. Moving a coat from hook `i` to hook `j` counts as `|i - j|` steps, and a coat that stays where it is counts as `0`.

Coats with the same number may go to their hooks in any order. Return the smallest possible total number of steps.

**Example**

```
tickets = [8, 5, 8, 2]
answer  = 6
```

The final row is `[2, 5, 8, 8]`. The coat with number 2 moves 3 steps and the one with number 5 stays. The two coats with number 8 start at hooks 0 and 2 and end at hooks 2 and 3, which takes 3 steps in total.

**Constraints**

- `1 <= tickets.length <= 10^5`
- `-10^9 <= tickets[i] <= 10^9`
- The answer can be larger than a 32-bit integer.
