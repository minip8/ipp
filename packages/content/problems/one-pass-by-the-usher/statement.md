A row of folding theatre seats is given as a string: `U` is a seat that is up, `D` is a seat that is down.

An usher may walk once along **one unbroken stretch** of the row, of any length, and change **every** seat in it: up becomes down and down becomes up. The usher may also leave the row as it is.

Afterwards somebody counts the seats that are up. Return how many **different counts** are possible.

**Example**

```
seats  = "DDUD"
answer = 4
```

| stretch changed | row afterwards | seats up |
|---|---|---|
| the third seat | `DDDD` | 0 |
| none | `DDUD` | 1 |
| the first seat | `UDUD` | 2 |
| the first two seats | `UUUD` | 3 |

Four seats up is not possible, because the three seats that are down are not next to each other.

**Constraints**

- `1 <= seats.length <= 10^5`
- `seats` contains only `U` and `D`
