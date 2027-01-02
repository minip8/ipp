One thread publishes items, and several threads listen. **Every** listener gets **every** item, in order. The items pass through a ring of fixed size: an item may be overwritten only when all listeners have read it, so the slowest one holds up the publisher.

Write `BroadcastRing`. Nothing in it waits. If a call cannot do its work now, it says so, and the caller decides what to do.

- `BroadcastRing(capacity, readers)` makes an empty ring. The listeners have the numbers `0` to `readers - 1`.
- `tryPublish(item)` adds an item and returns `true`. If some listener still has `capacity` items to read, it returns `false` and nothing changes.
- `tryRead(reader)` returns the next item for this listener, or nothing if it has read everything so far. Nothing is an empty `optional` in C++ and `None` in Python.
- `waiting(reader)` returns how many published items this listener has not read yet.
- `leave(reader)`: the listener stops for good. From now on it gets nothing, `waiting` is `0` for it, and it no longer holds up the publisher.

When all listeners have left, `tryPublish` always succeeds.

**Threads**

One thread calls `tryPublish`. For each listener, one thread calls `tryRead`, `waiting` and `leave`. All these threads run at the same time.

Do it without a lock, so that the threads disturb each other as little as possible. The tests cannot see whether you did, and cannot prove that your memory order is right, so be ready to explain it.

In C++ the ring is a template. `T` can be copied, and has a default constructor.

**How the tests call it**

You write only `BroadcastRing`. `publish`, `read`, `waiting` and `leave` call one ring from a single thread. `read` returns `-1` for nothing.

`transfer(items, leaveAfter)` makes a new ring of the same size, and starts a publisher and one thread for each listener. The publisher publishes `items` numbered items and tries again whenever it is refused. Listener 0 leaves after `leaveAfter` items, or stays if that is `-1`. Returns for each listener how many of the items it got were the right one at the right place.

**Example**

```
BroadcastRing(2, 2)
publish(5)    -> true
publish(6)    -> true
read(0)       -> 5
publish(7)    -> false     listener 1 has not read 5 yet
read(1)       -> 5
publish(7)    -> true
waiting(0)    -> 2
leave(1)
read(0)       -> 6
publish(8)    -> true
read(1)       -> -1
```

**Constraints**

- `1 <= capacity <= 1000`, `1 <= readers <= 15`
- at most 10,000 items in one test
