from collections import OrderedDict
from heapq import heappop, heappush


class ExpiringCache:
    def __init__(self, capacity: int):
        self.capacity = capacity
        self.entries = OrderedDict()  # key -> (value, expiry), last written at the end
        self.expiries = []  # heap of (expiry, key); may hold pairs that were replaced since

    def _drop_expired(self, time):
        while self.expiries and self.expiries[0][0] <= time:
            expires, key = heappop(self.expiries)
            entry = self.entries.get(key)
            if entry and entry[1] == expires:
                del self.entries[key]

    def set(self, time: int, key: int, value: int, ttl: int) -> int:
        self._drop_expired(time)
        evicted = -1
        if key not in self.entries and len(self.entries) == self.capacity:
            evicted, _ = self.entries.popitem(last=False)
        self.entries[key] = (value, time + ttl)
        self.entries.move_to_end(key)
        heappush(self.expiries, (time + ttl, key))
        return evicted

    def get(self, time: int, key: int) -> int:
        self._drop_expired(time)
        entry = self.entries.get(key)
        return entry[0] if entry else -1

    def size(self, time: int) -> int:
        self._drop_expired(time)
        return len(self.entries)
