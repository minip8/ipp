A pond is a row of lily pads, given as a string `pond`. Each pad is one character:

- `F`: a frog sits on it,
- `*`: a fly sits on it,
- `.`: it is empty.

You tell the frogs when to hop, one hop at a time. A hop takes one frog exactly **three pads to the right**. Each frog can hop any number of times, and the frogs can hop in any order.

- A frog cannot land on a pad where another frog is sitting at that moment, and cannot leave the row.
- It may hop over frogs and flies. They are not affected.
- A frog that lands on a fly eats it. The pad it left is then empty.

Return the largest number of flies that can be eaten.

**Example**

```
pond   = "*F.F**.*."
answer = 2
```

Counting pads from 0, the frog on pad 1 hops to pad 4 and then to pad 7, and eats a fly on each. The frog on pad 3 can only reach pad 6, which is empty. No frog can get to the flies on pads 0 and 5.

**Constraints**

- `1 <= pond.length <= 10^5`
- `pond` contains only `F`, `*` and `.`
