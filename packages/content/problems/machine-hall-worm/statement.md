A worm is loose in a hall of machines. `hall[r][c]` is the state of one machine at hour 0:

- `.` clean
- `*` infected
- `P` patched: it can never be infected
- `X` crashed

A machine has up to eight **neighbours**, diagonals included. Every hour all machines change at the same time, judging only by the states at the start of that hour. Let `k` be the number of infected neighbours of a machine:

1. A clean machine becomes infected if `k >= spread`.
2. An infected machine crashes if `k >= crash`.
3. An infected machine that does not crash becomes patched once it has been infected for `repair` hours. One that was infected at hour `h` is patched at hour `h + repair`; those infected in `hall` count from hour 0.

Patched and crashed machines never change again. This goes on until no machine is infected.

At hour 0, before anything spreads, you may switch off **one whole row or one whole column**, or nothing. A machine that is switched off does nothing for the rest of the time: it is not infected, does not infect others and never crashes.

Return the smallest possible number of machines that crash. Machines that are `X` in `hall` do not count.

**Example**

```
hall   = [".*.",
          "*.*",
          "..."]
spread = 2, crash = 2, repair = 2
answer = 0
```

If nothing is switched off, the machine in the middle of the top row has two infected neighbours, `(1, 0)` and `(1, 2)`, and crashes in the first hour, and so do both of them later. Switching off row 1 leaves a single infected machine, which infects nobody and is patched at hour 2.

**Constraints**

- `1 <= rows, cols <= 12`
- `1 <= spread, crash <= 8`, `1 <= repair <= 5`
