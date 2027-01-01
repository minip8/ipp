import heapq


class TicketPile:
    def __init__(self, urgencies: list[int]):
        self.pile = []  # (urgency, id), top at the end
        self.heap = []  # (-urgency, -id)
        self.removed = set()  # ids taken from one structure and still in the other
        self.next_id = 0
        for urgency in urgencies:
            self.add(urgency)

    def add(self, urgency: int) -> None:
        self.pile.append((urgency, self.next_id))
        heapq.heappush(self.heap, (-urgency, -self.next_id))
        self.next_id += 1

    def _clean(self) -> bool:
        """Drops removed tickets from both ends; returns whether any ticket is left."""
        while self.pile and self.pile[-1][1] in self.removed:
            self.removed.remove(self.pile.pop()[1])
        while self.heap and -self.heap[0][1] in self.removed:
            self.removed.remove(-heapq.heappop(self.heap)[1])
        return bool(self.pile)

    def top(self) -> int:
        return self.pile[-1][0] if self._clean() else -1

    def takeTop(self) -> int:
        if not self._clean():
            return -1
        urgency, id = self.pile.pop()
        self.removed.add(id)
        return urgency

    def most(self) -> int:
        return -self.heap[0][0] if self._clean() else -1

    def takeMost(self) -> int:
        if not self._clean():
            return -1
        urgency, id = heapq.heappop(self.heap)
        self.removed.add(-id)
        return -urgency
