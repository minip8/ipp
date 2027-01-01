Before a fun run, the runners stand in a line to get their bibs. Every runner has a favourite number: `wishes[i]` is the number that runner `i` wants, and runner `0` is at the front of the line.

The runner at the front asks for the number they want.

- If nobody has that number yet, they get it and leave the line.
- If it is taken, they now want the number **one higher**, and go to the **back** of the line. They do not ask for the new number until they are at the front again.

This goes on until the line is empty. There is a bib for every number, however high.

Return an array with the number that each runner gets, in the order of `wishes`.

**Example**

```
wishes = [7, 7, 7, 8]
answer = [7, 9, 10, 8]
```

| at the front | asks for | result |
|---|---|---|
| runner 0 | 7 | gets it |
| runner 1 | 7 | taken, goes to the back and wants 8 |
| runner 2 | 7 | taken, goes to the back and wants 8 |
| runner 3 | 8 | gets it |
| runner 1 | 8 | taken, goes to the back and wants 9 |
| runner 2 | 8 | taken, goes to the back and wants 9 |
| runner 1 | 9 | gets it |
| runner 2 | 9 | taken, goes to the back and wants 10 |
| runner 2 | 10 | gets it |

**Constraints**

- `1 <= wishes.length <= 1000`
- `1 <= wishes[i] <= 10^9`
