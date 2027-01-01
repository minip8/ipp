A river system has `n` measuring stations, numbered `0` to `n - 1` in no particular order. The map is drawn from the sea upwards: station `mouth` is the last one before the sea, and directly upstream of station `i` are the stations `left[i]` and `right[i]`, one on each arm of the river. A value of `-1` means that there is no station on that arm.

Every station lies upstream of the mouth and can be reached from it in exactly one way.

Two paper boats are put into the water at stations `a` and `b`. Each floats downstream, station by station, until it passes the mouth. A boat also passes the station where it starts.

Return the **first** station on the way down that both boats pass.

**Example**

```
left  = [-1, 4, -1, 0, -1, 2]
right = [-1, 5, -1, 1, -1, -1]
mouth = 3

        0     4     2
         \     \    |
          \     \   5
           \     \ /
            \     1
             \   /
               3
               |
              sea

a = 4, b = 2   ->   1
a = 5, b = 2   ->   5
a = 0, b = 4   ->   3
```

The boat from station 2 passes 5, 1 and 3, and the boat from station 4 passes 1 and 3, so they first share station 1. A boat from station 2 passes station 5, where the other one starts, so there the answer is 5 itself.

**Constraints**

- `1 <= n <= 10^4`, `left.length = right.length = n`
- `-1 <= left[i], right[i] < n`
- `0 <= mouth, a, b < n`; `a` and `b` may be the same station
- No station is more than 400 steps upstream of the mouth.
