A service runs on several pods, numbered from `0`. A router picks the pod for each request and never picks one that is down. It knows two ways to pick: in turn, and by user, so that a user keeps coming back to the same pod.

A colleague wrote a first version of the picking in turn, and it is **wrong in more than one way**. In C++ and Python the editor starts with that version. Fix it or replace it, then add the picking by user.

- `PodRouter(points)` sets up `points.length` pods, all healthy. `points[p]` lists the places of pod `p` on a ring (see `route`).
- `setStatus(pod, status)` records that a pod is now `"healthy"` or `"down"`. It may already have that status.
- `next()` picks **in turn**. It returns the first healthy pod after the pod returned by the last successful `next()`, in the order of the numbers, going back to `0` after the highest. The very first search starts at pod `0`.
- `route(key)` picks **by user**, where `key` is the user's place on the ring. Starting at `key` and moving towards higher places, it returns the pod of the first point that belongs to a healthy pod. A point exactly at `key` counts. After the highest point the search goes on from the lowest.

Both return `-1` if every pod is down; such a call to `next()` does not change whose turn it is. Calls of `route` have no effect on `next`.

**Example**

```
PodRouter([[10, 60], [30], [45, 80]])
next()                   -> 0
setStatus(1, "down")
next()                   -> 2      pod 1 is down
route(20)                -> 2      30 belongs to pod 1, 45 to pod 2
route(50)                -> 0      the point at 60
route(81)                -> 0      past the highest point, so the one at 10
setStatus(1, "healthy")
next()                   -> 0      after pod 2 comes pod 0
next()                   -> 1
route(20)                -> 1      the point at 30 again
```

**Constraints**

- `1 <= points.length <= 1000`; every pod has 1 to 20 points, and there are at most `10^4` points in total
- Points and keys are between `0` and `10^9`, and no two points are equal
- At most `10^4` calls
