A canal runs dead straight and never ends. At noon, barge `i` is `position[i]` metres from the first lock and sails **away** from the lock at a constant `speed[i]` metres per minute. A barge with speed `0` is moored. No two barges are at the same place at noon, and the list is in no particular order.

The canal is wide, so barges pass each other without slowing down. All of them sail on forever.

Two barges **meet** if at some moment after noon they are at exactly the same distance from the lock. Return the number of pairs of barges that ever meet.

**Example**

```
position = [40, 0, 90, 10]
speed    = [3, 5, 1, 3]
answer   = 5
```

Barge 1 starts last and is the fastest, so it meets all three others. Barge 0 catches barge 2 after 25 minutes, and so does barge 3, after 40 minutes. Barges 0 and 3 have the same speed and stay 30 metres apart.

**Constraints**

- `1 <= position.length <= 3 * 10^4`, `speed.length == position.length`
- `0 <= position[i], speed[i] <= 10^9`
- All values in `position` are different.
