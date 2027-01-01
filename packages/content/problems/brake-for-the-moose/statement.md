A moose stands on the rails ahead of a night train and does not move. The train's computer decides, again and again, whether the driver can still wait or has to brake right now.

- `speed` is the speed of the train in metres per second.
- `distance` is the distance to the moose in metres.
- `deceleration` is the hardest the train can brake, in metres per second squared.

A train that brakes this hard from now on loses `deceleration` metres per second of speed in every second, evenly, until it stands still. The length of track it covers in that time is its **stopping distance**.

Return `true` if the stopping distance is **at least** `distance`, and `false` if it is smaller. If the two are equal the answer is `true`, also for a train that stands still right in front of the moose (`speed = 0`, `distance = 0`).

The comparison has to be exact for all inputs allowed below.

**Examples**

```
speed = 30, distance = 500, deceleration = 1   ->  false
speed = 30, distance = 450, deceleration = 1   ->  true
```

With a deceleration of 1 the train needs 30 seconds to stop. Its speed falls evenly from 30 to 0, so it covers 30 * 15 = 450 metres.

**Constraints**

- `0 <= speed, distance <= 10^9`
- `1 <= deceleration <= 10^9`
