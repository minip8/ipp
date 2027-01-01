An ice cream van sells one thing only: a cone with three scoops of **three different** flavours. Near the end of the day, `scoops[i]` is the number of scoops left of flavour `i`.

Return the **largest** number of cones the van can still sell. Scoops may be left over.

**Example**

```
scoops = [4, 1, 3, 2]
answer = 3
```

Three cones are possible: two with the flavours 0, 2 and 3, and one with the flavours 0, 1 and 2. One scoop of flavour 0 is left. Four cones would need 12 scoops, and there are only 10.

**Constraints**

- `1 <= scoops.length <= 10^5`
- `0 <= scoops[i] <= 10^9`
