A tiny machine works on a stack of integers, each of which must stay in the range `0` to `2^20 - 1` (`1048575`). A **program** is a string of instructions separated by single spaces, run from left to right on an initially empty stack:

| Instruction | Effect |
|---|---|
| a number, e.g. `42` | push it |
| `POP` | remove the top element |
| `DUP` | push a copy of the top element |
| `+` | pop the top two elements and push their sum |
| `-` | pop the top element `a`, then the next one `b`, and push `a - b` |

The program **fails** if an instruction needs more elements than the stack holds, if any value pushed (a number in the program or a result) is outside `0 .. 2^20 - 1`, or if the stack is empty when the program ends.

Return the top element of the stack after the last instruction, or `-1` if the program fails.

**Example**

```
"4 5 6 - 7 +"   ->   8
```

The stack goes `[4]`, `[4, 5]`, `[4, 5, 6]`, then `-` pops 6 and 5 and pushes `6 - 5 = 1`: `[4, 1]`. Then `[4, 1, 7]`, and `+` gives `[4, 8]`. The top is 8.

```
"13 DUP 4 POP 5 DUP + DUP + -"   ->   7
"5 6 + -"                        ->   -1     (- needs two elements, the stack holds one)
"3 DUP 5 - -"                    ->   -1     (the first - pushes 5 - 3 = 2; the second computes 2 - 3 = -1, out of range)
```

**Constraints**

- `1 <= program.length <= 2 · 10^5`
- Every instruction is one of the five forms; numbers are decimal without sign or leading zeros (except `0` itself) and at most `10^9`.
