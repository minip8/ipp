A farm has `n` gates, numbered `0` to `n - 1`. `tracks[i] = [a, b]` is a track between gates `a` and `b` that can be walked in both directions in one minute. Implement `Farm(n, tracks)`:

- `steps(start, home)`: the number of minutes of a shortest route from `start` to `home`, `0` if they are the same gate, or `-1` if there is no route.
- `onTheWay(start, home)`: every gate that lies on **at least one** shortest route from `start` to `home`, both ends included, in increasing order. Return an empty list if there is no route.
- `safe(hen, fox, home)`: whether the hen can get home without being caught, by the rules below.

**The hen and the fox**

- Both start at minute 0. The hen picks one of her shortest routes from `hen` to `home` and walks one track every minute, without stopping.
- In each minute the fox either walks one track or stays where it is. It knows the hen's route, and it may enter any gate, `home` included.
- The hen is caught if both are at the same gate at the same minute, or if both walk the same track in opposite directions during the same minute. This includes the gate she starts from and the minute in which she reaches `home`.
- Once she is at `home` and not caught, she is safe for good.

`safe` returns `true` if the hen has a shortest route on which the fox cannot catch her, **whatever** it does. It returns `false` if she has no route home.

**Example**

```
Farm(7, [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [4, 5], [5, 6]])

steps(0, 4)      -> 3
onTheWay(0, 4)   -> [0, 1, 2, 3, 4]
onTheWay(1, 4)   -> [1, 3, 4]
safe(0, 6, 3)    -> true
safe(0, 6, 4)    -> false
```

- From gate 0 to gate 4 there are two shortest routes, `0, 1, 3, 4` and `0, 2, 3, 4`.
- With `home = 3`, the hen gets home at minute 2, and the fox is no nearer than gate 4 by then.
- With `home = 4`, the hen walks from gate 3 to gate 4 in the third minute on either route. The fox can be at gate 4 at minute 2 and walk towards her.

**Constraints**

- `1 <= n <= 10^4`, `0 <= tracks.length <= 2 * 10^4`
- `0 <= a, b < n`, `a != b`, and no two tracks join the same pair of gates
- At most 20 calls
