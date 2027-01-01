Radio stations stand along a straight motorway. `stations[i] = [position, reach]` can be heard at every kilometre from `position - reach` to `position + reach`, both ends included.

You want to park at a whole kilometre where as many stations as possible can be heard. Return that kilometre. If several are equally good, return the **smallest**.

Kilometres are counted from a junction in the middle of the motorway, so they can be negative. The motorway goes on beyond the last station in both directions.

**Example**

```
stations = [[4, 3], [9, 2], [6, 1], [-5, 4]]
answer   = 7
```

The stations are heard from 1 to 7, from 7 to 11, from 5 to 7 and from -9 to -1. Three of them can be heard at kilometre 7, and nowhere can you hear more.

**Constraints**

- `1 <= stations.length <= 10^5`
- `-10^9 <= position <= 10^9`
- `0 <= reach <= 10^9`
