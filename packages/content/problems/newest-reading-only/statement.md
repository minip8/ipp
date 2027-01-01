A weather mast has sensors numbered `0` to `sensors - 1`, and a slow screen shows their readings one by one. When a sensor sends a new reading before its last one was shown, the old one is useless. Write the queue between them: it never holds more than **one reading per sensor**, the newest.

- `ReadingQueue(sensors)` starts empty.
- `push(sensor, value)` adds a reading. If the sensor has no reading waiting, the reading goes to the back of the queue and the call returns `true`. If it has one waiting, the new value **replaces** the old one, which **keeps its place** in the queue, and the call returns `false`.
- `pop()` removes the reading at the front and returns `[sensor, value]`, or an empty array if nothing is waiting.
- `size()` returns the number of readings waiting.

A value can be any 32-bit integer: negative, zero, or the smallest one there is. No value means "nothing here".

Every call must take constant time, however many readings are waiting. The queue must also reserve all its memory in the constructor: apart from the array that `pop` returns, no later call may allocate. The tests cannot see this, but the interviewer will look for it.

**Example**

```
ReadingQueue(4)
push(2, -5)  -> true
push(0, 13)  -> true
push(2, -7)  -> false     replaces -5 and stays in front of sensor 0
size()       -> 2
pop()        -> [2, -7]
push(2, -6)  -> true      nothing of sensor 2 was waiting, so it goes to the back
pop()        -> [0, 13]
pop()        -> [2, -6]
pop()        -> []
```

**Constraints**

- `1 <= sensors <= 10^5`
- `0 <= sensor < sensors`, and `value` is between `-2^31` and `2^31 - 1`
- At most `10^5` calls
