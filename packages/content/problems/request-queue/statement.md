A server handles requests one at a time, first come first served. Request `i` arrives at time `arrivals[i]` and needs `durations[i]` units of uninterrupted processing. Requests are listed in order of arrival (`arrivals` is non-decreasing; requests with the same arrival time arrive in list order).

Requests that arrive while the server is busy wait in a **waiting room** that holds at most `capacity` requests (the one being processed does not count). The rules:

- When the server finishes a request it immediately starts the one that has waited longest, if any.
- A request finishing at time `t` has left, and the next waiting one has started, **before** any request arriving at time `t` is considered.
- An arriving request starts at once if the server is idle. Otherwise it joins the waiting room if fewer than `capacity` requests are waiting, and is **dropped** if the room is full.

Return an array whose `i`-th entry is the time request `i` finishes, or `-1` if it was dropped.

**Example**

```
arrivals  = [0, 1, 2, 6, 10]
durations = [5, 2, 2, 1, 1]
capacity  = 1                  ->   [5, 7, -1, 8, 11]
```

Request 0 runs from 0 to 5. Request 1 arrives while it runs and takes the one place in the waiting room; request 2 finds the room full and is dropped. At 5 request 1 starts (finishing at 7), so request 3 arrives at 6 to an empty room, waits, and runs from 7 to 8. Request 4 arrives to an idle server.

**Constraints**

- `1 <= arrivals.length == durations.length <= 10^5`
- `0 <= arrivals[i] <= 10^9`, non-decreasing
- `1 <= durations[i] <= 10^6`
- `0 <= capacity <= 10^5`
