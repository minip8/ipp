from collections import OrderedDict


class RuleCache:
    def __init__(self, capacity: int):
        self.capacity = capacity
        self.entries = OrderedDict()  # key -> value, least recently used first

    def get(self, key: int) -> int:
        if key not in self.entries:
            return -1
        self.entries.move_to_end(key)
        return self.entries[key]

    def put(self, key: int, value: int) -> int:
        """Returns the evicted key, or -1."""
        evicted = -1
        if key not in self.entries and len(self.entries) == self.capacity:
            evicted, _ = self.entries.popitem(last=False)
        self.entries[key] = value
        self.entries.move_to_end(key)
        return evicted

    def setRule(self, rule: str) -> None:
        pass
