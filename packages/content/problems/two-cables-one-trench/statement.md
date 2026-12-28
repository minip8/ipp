A town has `n` crossings, numbered `0` to `n - 1`, and `streets[i] = [u, v]` joins crossings `u` and `v`. Two buildings, at crossings `a` and `b`, are to be connected to the network hub at crossing `hub`, each with its own cable.

A cable runs along streets in either direction, and every street it uses has to be dug up. A street is dug up only once, even if both cables use it.

Return the smallest number of streets that must be dug up so that both buildings have a cable to the hub, or `-1` if that is impossible.

**Example**

```
n = 7
streets = [[0, 2], [2, 6], [1, 3], [3, 6], [0, 4], [1, 4], [4, 5], [5, 6]]
a = 0, b = 1, hub = 6
answer = 4
```

The shortest way from 0 to the hub is `0-2-6` and from 1 it is `1-3-6`, two streets each and none in common, so four in total. The other way, `0-4-5-6` and `1-4-5-6`, also takes four, because the streets `4-5` and `5-6` are shared.

**Constraints**

- `1 <= n <= 10^4`, `0 <= streets.length <= 2 * 10^4`
- `u != v`, and two crossings are joined by at most one street.
- `a`, `b` and `hub` are crossings; some of them may be the same.
