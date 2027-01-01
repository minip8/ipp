from collections import OrderedDict

MAX_SIZE = 20


class WalkInList:
    def __init__(self):
        self.queues = [OrderedDict() for _ in range(MAX_SIZE + 1)]  # by size: id -> arrival number
        self.size_of = {}  # waiting groups only
        self.arrivals = 0

    def join(self, id: int, size: int) -> bool:
        if id in self.size_of:
            return False
        self.size_of[id] = size
        self.queues[size][id] = self.arrivals
        self.arrivals += 1
        return True

    def leave(self, id: int) -> bool:
        if id not in self.size_of:
            return False
        del self.queues[self.size_of.pop(id)][id]
        return True

    def seat(self, capacity: int) -> int:
        fronts = [next(iter(q.items())) for q in self.queues[1:capacity + 1] if q]
        if not fronts:
            return -1
        id, _ = min(fronts, key=lambda front: front[1])
        self.leave(id)
        return id
