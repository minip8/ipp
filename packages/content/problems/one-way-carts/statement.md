A mine has one narrow tunnel, divided into a row of places. Each place is empty or holds one cart. A string describes the tunnel from left to right:

- `L` is a cart that can only roll to the **left**,
- `R` is a cart that can only roll to the **right**,
- `.` is an empty place.

In one move, one cart rolls one place in its direction, and only if that place is empty. Carts cannot pass each other, leave the tunnel or turn around. Carts of the same kind look the same.

You have two pictures of the tunnel, `before` and `after`, of the same length. Return `true` if some number of moves, possibly none, turns `before` into `after`, and `false` otherwise.

**Example**

```
before = "R..L."
after  = ".RL.."
answer = true
```

The `R` rolls one place to the right, giving `.R.L.`, and then the `L` rolls one place to the left, giving `.RL..`.

**Constraints**

- `1 <= before.length == after.length <= 10^5`
- both strings contain only `L`, `R` and `.`
