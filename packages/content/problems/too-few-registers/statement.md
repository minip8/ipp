A compiler wants to keep `n` variables, numbered `0` to `n - 1`, in `k` registers, numbered `0` to `k - 1`. Two variables **clash** if they are needed at the same time, and then they must not share a register. `clashes[i] = [a, b]` says that `a` and `b` clash. A variable that gets no register is kept in memory instead.

The compiler works in two passes.

**1. Remove.** Take the variables away one at a time until none are left. At each step, count for every variable its clashes with variables that have **not been removed yet**.

- If some variables have fewer than `k`, remove the one with the smallest number among them.
- Otherwise, remove the variable with the **most** clashes left. If several have the most, remove the one with the smallest number.

**2. Assign.** Go through the variables in the **reverse** order: the last one removed comes first. Give each variable the lowest register that no variable clashing with it has been given so far. If all `k` are taken, the variable goes to memory. It then takes up no register.

Return an array of length `n`: entry `v` is the register of variable `v`, or `-1` if it is kept in memory.

**Example**

```
n = 5, k = 2
clashes = [[0, 1], [0, 2], [1, 2], [2, 3], [3, 4]]
answer  = [-1, 1, 0, 1, 0]
```

| removed | why |
|---|---|
| 4 | one clash |
| 3 | one clash left, with 2 |
| 0 | 0, 1 and 2 all have two clashes left, and 0 is the smallest |
| 1 | one clash left, with 2 |
| 2 | no clashes left |

In reverse: 2 gets register 0, 1 gets register 1, 0 clashes with both and goes to memory, 3 gets register 1 and 4 gets register 0.

**Constraints**

- `1 <= n <= 5000`, `0 <= clashes.length <= 10^4`, `1 <= k <= 5000`
- `0 <= a, b < n` and `a != b`. No pair is listed twice, in either order.
