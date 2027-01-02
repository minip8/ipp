Several threads put items into a queue, and several other threads take them out. Write the queue, `BlockingQueue`. It holds at most `capacity` items.

- `put(item)` adds an item at the back. While the queue is full it **waits**, and returns once the item has been added.
- `take()` removes the item at the front and returns it. While the queue is empty it **waits**.
- `size()` returns the number of items in the queue at this moment. It never waits for an item or for room.

Any thread may call any method at any time. Items leave in the order in which they were added, none is lost and none is given out twice.

A waiting thread must sleep and not use the processor. Whenever there is an item and somebody waits for one, or room and somebody waits for that, a waiting thread must wake up and go on.

In C++ the queue is a template. `T` can be copied, and has a default constructor.

Build it from a lock and condition variables. Do not use a ready-made blocking queue such as Python's `queue.Queue`.

**How the tests call it**

You write only `BlockingQueue`. The tests start real threads and report what happened:

- `roundTrip(items)`: one thread puts all items and then takes them all. Returns what it took.
- `putsWithoutTake(n)`: one thread puts `n` items while nobody takes. Returns how many calls of `put` have returned, and the `size()`. The queue is then emptied.
- `takesWithoutPut(n)`: `n` threads call `take` on the empty queue. Returns how many have an item, and how many have one after `n` items were put.
- `transfer(producers, consumers, itemsEach)`: every producer puts `itemsEach` different items, and the consumers take them all. Returns the number of different items received, of items received again, and of items that came after a later item of the same producer.
- `spinsWhileFull()` and `spinsWhileEmpty()`: whether the processor is busy while threads wait.

If your threads get stuck, the test ends with the time limit.

**Constraints**

- `1 <= capacity <= 100`
- at most 16 threads and 5,000 items at a time
