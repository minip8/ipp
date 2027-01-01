from collections import deque
from heapq import heappop, heappush


class LuggageLockers:
    def __init__(self, sizes: list[int], hold: int):
        self.sizes = sizes
        self.hold = hold
        self.free = [[] for _ in range(11)]  # size -> heap of free locker numbers
        for locker, size in enumerate(sizes):
            self.free[size].append(locker)  # ascending, so already a heap
        self.locker_of = {}  # ticket that still works -> locker
        self.expiries = deque()  # (time, ticket), oldest first
        self.issued = 0

    def store(self, time: int, size: int) -> list[int]:
        self._clear_expired(time)
        for free in self.free[size:]:
            if free:
                locker = heappop(free)
                self.issued += 1
                self.locker_of[self.issued] = locker
                self.expiries.append((time + self.hold, self.issued))
                return [locker, self.issued]
        return []

    def collect(self, time: int, ticket: int) -> int:
        self._clear_expired(time)
        return self._release(ticket)

    def _clear_expired(self, time):
        while self.expiries and self.expiries[0][0] <= time:
            self._release(self.expiries.popleft()[1])

    def _release(self, ticket):
        locker = self.locker_of.pop(ticket, -1)
        if locker >= 0:
            heappush(self.free[self.sizes[locker]], locker)
        return locker
