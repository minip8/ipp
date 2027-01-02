class BroadcastRing:
    def __init__(self, capacity: int, readers: int):
        self.capacity = capacity
        self.slots = [None] * capacity
        self.published = 0  # written by the publisher only
        self.read = [0] * readers  # items read so far, each written by its listener only; None: gone
        self.slowest = 0  # the publisher's last look at the listeners

    def tryPublish(self, item) -> bool:
        if self.published - self.slowest == self.capacity:
            self.slowest = min((n for n in self.read if n is not None), default=self.published)
            if self.published - self.slowest == self.capacity:
                return False
        self.slots[self.published % self.capacity] = item
        self.published += 1  # only now can the listeners see it
        return True

    def tryRead(self, reader: int):
        n = self.read[reader]
        if n is None or n == self.published:
            return None
        item = self.slots[n % self.capacity]
        self.read[reader] = n + 1  # only now can the slot be overwritten
        return item

    def waiting(self, reader: int) -> int:
        n = self.read[reader]
        return 0 if n is None else self.published - n

    def leave(self, reader: int) -> None:
        self.read[reader] = None
