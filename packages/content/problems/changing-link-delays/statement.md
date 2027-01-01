A live video stream is passed on between `n` cities, numbered `0` to `n - 1`. A city that receives the stream sends it on over all of its outgoing links at once. The delay of a link can change at any time.

- `RelayNetwork(n, links)` sets up the network. `links[i] = [from, to, delay]` is link number `i`: it goes **one way** and takes `delay` milliseconds.
- `setDelay(link, delay)` gives link number `link` a new delay.
- `arrivals(source)` returns a list of `n` numbers: for each city, the shortest time in which a stream that starts in `source` can reach it with the current delays, or `-1` if it cannot. The entry of `source` itself is `0`.

There can be several links between the same two cities, and a link from a city to itself.

**Example**

```
RelayNetwork(4, [[0, 1, 5], [1, 2, 4], [0, 2, 12]])
arrivals(0)     -> [0, 5, 9, -1]      city 2 is reached through city 1
setDelay(1, 9)
arrivals(0)     -> [0, 5, 12, -1]     now the direct link is faster
arrivals(1)     -> [-1, 0, 9, -1]
setDelay(0, 2)
arrivals(0)     -> [0, 2, 11, -1]
```

**Constraints**

- `1 <= n <= 500`, `0 <= links.length <= 5000`
- `1 <= delay <= 10^6`
- At most `5000` calls of `setDelay` and at most `100` of `arrivals`
