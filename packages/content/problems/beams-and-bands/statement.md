Ground stations on a planet want to talk to relays flying above it. Decide which relay serves each station, and on which radio band.

`stations`, `relays` and `others` are lists of points `[x, y, z]` with the centre of the planet at `[0, 0, 0]`. The relays are ours. The `others` belong to somebody else, and our beams must not point towards them.

**When a relay is usable for a station**

- **Steep enough:** seen from the station, the relay is at most 45° away from straight up. Straight up is the direction from the centre of the planet to the station.
- **Clear of others:** seen from the station, the angle between the relay and each of the `others` is at least 30°.

**What one relay can do**

- It serves at most `most` stations.
- It has four bands, `0` to `3`. Two stations are **close** if the angle between them, seen from the relay, is so small that its cosine is greater than `0` and the **square** of its cosine is greater than `97/100`. That is about 10°. Close stations cannot be on the same band of the same relay.

**The plan**

Serving as many stations as possible is very hard, so use this method:

1. Count the usable relays of each station. Handle the stations from the smallest count to the largest, and those with equal counts by index.
2. For each station look at the usable relays that serve fewer than `most` stations and have a band on which no station is close to this one. Of these take the relay that serves the fewest stations so far, and if several are equal the one with the smallest index.
3. Use the smallest band that is possible there. A station is never moved later.

Return a list with `[relay, band]` for each station, in the order of `stations`, or `[-1, -1]` if it is not served. Your comparisons have to be **exact**: some tests have angles of exactly 45°, and others miss a limit by very little.

**Example**

```
stations = [[0,0,600], [10,0,600], [60,0,600], [300,0,600]]
relays   = [[0,0,700], [120,0,700]]
others   = []
most     = 5
answer   = [[0,0], [0,1], [1,0], [-1,-1]]
```

Stations 0 and 1 can only use relay 0. Seen from there they are about 6° apart, so they need different bands. Station 2 can use both relays, and relay 1 serves nobody yet. Station 3 has both relays too low in its sky.

**Constraints**

- `1 <= stations.length <= 1000`, `0 <= relays.length <= 100`, `0 <= others.length <= 20`, `1 <= most <= 50`
- All coordinates are between `-5000` and `5000`.
- No station is at the centre of the planet, and no station is at the same point as a relay or one of the `others`.
