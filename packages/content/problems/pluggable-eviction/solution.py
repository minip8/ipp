import heapq


class Entry:
    def __init__(self, value: int, now: int):
        self.value = value
        self.added = self.last_use = now
        self.uses = 1


# A rule ranks entries; the lowest rank is evicted. last_use and added are unique, so there are no ties.
RULES = {
    "lru": lambda e: (e.last_use,),
    "lfu": lambda e: (e.uses, e.last_use),
    "fifo": lambda e: (e.added,),
}


class RuleCache:
    def __init__(self, capacity: int):
        self.capacity = capacity
        self.clock = 0
        self.rank = RULES["lru"]
        self.entries = {}
        self.heap = []  # (rank, key); a record is stale once the entry is gone or has another rank

    def _use(self, key: int, entry: Entry) -> None:
        self.clock += 1
        before = self.rank(entry)
        entry.last_use = self.clock
        entry.uses += 1
        after = self.rank(entry)
        if after != before:
            heapq.heappush(self.heap, (after, key))

    def _evict(self) -> int:
        while True:
            rank, key = heapq.heappop(self.heap)
            if key in self.entries and self.rank(self.entries[key]) == rank:
                del self.entries[key]
                return key

    def get(self, key: int) -> int:
        entry = self.entries.get(key)
        if entry is None:
            return -1
        self._use(key, entry)
        return entry.value

    def put(self, key: int, value: int) -> int:
        entry = self.entries.get(key)
        if entry is not None:
            entry.value = value
            self._use(key, entry)
            return -1
        evicted = self._evict() if len(self.entries) == self.capacity else -1
        self.clock += 1
        entry = self.entries[key] = Entry(value, self.clock)
        heapq.heappush(self.heap, (self.rank(entry), key))
        return evicted

    def setRule(self, rule: str) -> None:
        self.rank = RULES[rule]
        self.heap = [(self.rank(e), key) for key, e in self.entries.items()]
        heapq.heapify(self.heap)
