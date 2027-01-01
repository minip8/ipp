In a rental app, a scooter can be put on hold for a walk to the place where it stands. Every hold lasts the same number of minutes, unless it is extended.

- `ScooterHolds(minutes)` starts with no scooter on hold.
- `hold(time, scooter)` puts the scooter on hold until `time + minutes` and returns `true`. If the scooter is on hold already, it returns `false` and nothing changes.
- `extend(time, scooter)` makes the hold of the scooter last until `time + minutes` instead, and returns `true`. If the scooter is not on hold, it returns `false` and nothing changes.
- `held(time)` returns the number of scooters on hold.

A hold that lasts until `t` is over **at** time `t`: a call with exactly that time no longer sees it. Once its hold is over, a scooter can be put on hold again.

Every call carries the current time in minutes, which never decreases. Several calls may have the same time. No call may look through all scooters on hold each time.

**Example**

```
ScooterHolds(10)
hold(1, 70)    -> true      until 11
hold(4, 25)    -> true      until 14
extend(8, 70)  -> true      until 18
held(13)       -> 2
held(14)       -> 1         the hold of 25 is over
extend(14, 25) -> false
hold(15, 70)   -> false     still on hold until 18
hold(18, 70)   -> true      until 28
held(27)       -> 1
held(28)       -> 0
```

**Constraints**

- `1 <= minutes <= 10^9`
- `0 <= time <= 10^9`, `0 <= scooter <= 10^9`
- At most `10^5` calls
