from heapq import heappop, heappush


class BreadShelves:
    def __init__(self, shelves: int):
        self.shelves = shelves
        self.used = [0] * (shelves + 1)
        self.fresh = [0] * (shelves + 1)
        self.first = [[] for _ in range(shelves + 1)]  # freshest on top
        self.last = [[] for _ in range(shelves + 1)]  # stalest on top
        self.ids = set()
        self.loaves = []  # one entry per loaf, as an id can be used again: [shelf or 0, id, turns stale]
        self.events = []  # (time, loaf, whether it goes away or only turns stale)

    def _put(self, loaf: int, shelf: int) -> None:
        entry = self.loaves[loaf]
        entry[0] = shelf
        heappush(self.first[shelf], (-entry[2], entry[1], loaf))
        heappush(self.last[shelf], (entry[2], -entry[1], loaf))

    def _top(self, heap: list, shelf: int) -> int:
        while self.loaves[heap[0][2]][0] != shelf:
            heappop(heap)
        return heap[0][2]

    def _advance(self, time: int) -> None:
        while self.events and self.events[0][0] <= time:
            _, loaf, gone = heappop(self.events)
            shelf, id, _ = self.loaves[loaf]
            if not shelf:
                continue
            if gone:
                self.loaves[loaf][0] = 0
                self.used[shelf] -= 1
                self.ids.remove(id)
            else:
                self.fresh[shelf] -= 1

    def shelve(self, time: int, id: int, keep: int) -> bool:
        self._advance(time)
        if id in self.ids:
            return False
        for shelf in range(1, self.shelves + 1):
            if self.used[shelf] < 1 << shelf:
                break
        else:
            return False
        loaf = len(self.loaves)
        self.ids.add(id)
        self.loaves.append([shelf, id, time + keep])
        self._put(loaf, shelf)
        self.used[shelf] += 1
        self.fresh[shelf] += 1
        heappush(self.events, (time + keep, loaf, False))
        heappush(self.events, (time + 2 * keep, loaf, True))
        return True

    def _tidy(self) -> None:
        fresh = self.fresh
        for shelf in range(1, self.shelves):
            while 2 * fresh[shelf] < self.used[shelf] and fresh[shelf + 1]:
                back = self._top(self.last[shelf], shelf)
                forward = self._top(self.first[shelf + 1], shelf + 1)
                self._put(back, shelf + 1)
                self._put(forward, shelf)
                fresh[shelf] += 1
                fresh[shelf + 1] -= 1

    def sell(self, time: int, count: int) -> list[str]:
        self._advance(time)
        self._tidy()
        sold = []
        while len(sold) < count:
            gap = 0
            for shelf in range(1, self.shelves + 1):
                if not self.used[shelf]:
                    continue
                loaf = self._top(self.first[shelf], shelf)
                fresh = self.loaves[loaf][2] > time
                self.used[shelf] -= 1
                self.fresh[shelf] -= fresh
                if gap:
                    self._put(loaf, gap)
                    self.used[gap] += 1
                    self.fresh[gap] += fresh
                else:
                    self.loaves[loaf][0] = 0
                    self.ids.remove(self.loaves[loaf][1])
                    sold.append(f"{self.loaves[loaf][1]}:{'fresh' if fresh else 'stale'}")
                gap = shelf
            if not gap:
                break
        return sold
