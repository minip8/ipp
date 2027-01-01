A furniture shop has its depot at the start of a long straight road, at kilometre 0. Its delivery vans are parked along the road: van `i` stands at kilometre `vans[i]`.

`drops` lists today's deliveries in the order in which they **must** be made. Delivery `j` goes to kilometre `drops[j]`. For each delivery you choose one van. A van holds only one piece of furniture, so it first drives from where it stands **back to the depot**, loads, and then drives out to `drops[j]`. It stays there until it is chosen again. The next delivery starts when this one is done.

You may choose the same van many times and leave others unused. Return the smallest number of kilometres that all vans together have to drive.

**Example**

```
vans   = [3, 8]
drops  = [6, 2, 5]
answer = 24
```

| delivery | van | drives | vans stand at |
|---|---|---|---|
| to 6 | van 0 | `3 + 6 = 9` | 6, 8 |
| to 2 | van 0 | `6 + 2 = 8` | 2, 8 |
| to 5 | van 0 | `2 + 5 = 7` | 5, 8 |

**Constraints**

- `1 <= vans.length <= 10^5`
- `1 <= drops.length <= 10^5`
- `0 <= vans[i] <= 10^9`
- `1 <= drops[j] <= 10^9`
- Vans can stand at the same place.
