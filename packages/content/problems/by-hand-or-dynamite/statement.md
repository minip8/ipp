A mine is a tree of `n` chambers, numbered `0` to `n - 1`. Chamber `i` is reached from chamber `parent[i]`, and the entrance chamber has `parent[i] = -1`. Chambers are numbered in no particular order. Chamber `i` holds `gems[i]` gems.

**Every** chamber must be cleared, and a chamber can only be cleared after the one it is reached from. There are two ways to clear a chamber that holds `g` gems at that moment:

- **By hand.** You take out all `g` gems and pay the diggers `wages` gems, so you gain `g - wages`. This can be negative.
- **With dynamite.** You gain `g / 2`, rounded down. The blast also shakes every chamber below this one, directly or indirectly: each of them loses gems until it holds **half** of what it held, rounded down.

Several blasts above a chamber halve it several times.

Return the largest total gain.

**Example**

```
parent = [-1, 0, 0, 1]
gems   = [10, 60, 9, 21]
wages  = 15
answer = 54
```

| chamber | how | gain |
|---|---|---|
| 0 | by hand | `10 - 15 = -5` |
| 1 | by hand | `60 - 15 = 45` |
| 2 | dynamite | `4` |
| 3 | dynamite | `10` |

With dynamite in chamber 0 you would gain 5 there, but the other chambers would hold only 30, 4 and 10 gems.

**Constraints**

- `1 <= n <= 3 * 10^4`, and `parent` describes one tree.
- `0 <= gems[i], wages <= 10^9`
