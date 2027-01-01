A kayak goes down a straight river. The river has `lanes` lanes, numbered from `0` at the near bank, and `length` positions, numbered from `0` in the direction of the current.

The kayak starts in lane `0` at position `0` and must finish in lane `0` at position `length - 1`. Each stroke takes it exactly one position forward. With the same stroke it may also change to a neighbouring lane, or stay in its lane. It cannot leave the river.

`gates[i] = [lane, position]` is a gate. A route counts only if it passes through **every** gate, that is, it is in that lane at that position. The gates are given in no particular order.

Return the number of different routes, modulo `1000000007`. Two routes are different if they are in different lanes at some position.

**Example**

```
lanes = 3, length = 5

gates = []                 ->   9
gates = [[1, 2]]           ->   4     two ways to reach the gate, two ways home
gates = [[1, 3], [2, 2]]   ->   1     lanes 0, 1, 2, 1, 0
gates = [[0, 2], [1, 2]]   ->   0     no route is in two lanes at once
```

**Constraints**

- `1 <= lanes, length` and `lanes * length <= 4 * 10^5`
- `0 <= gates.length <= 1000`
- `0 <= lane < lanes`, `0 <= position < length`, and all gates are different.
