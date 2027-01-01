import heapq


class LiftBoard:
    def __init__(self, lifts: list[str], delay: int):
        self.column = {name: i + 1 for i, name in enumerate(sorted(lifts))}
        self.delay = delay
        self.newest = 0
        self.rows = {}  # minute -> open row
        self.open = []  # min-heap of the keys of rows

    def receive(self, minutes: list[int], names: list[str], riders: list[int]) -> list[list[int]]:
        for minute, name, count in zip(minutes, names, riders):
            row = self.rows.get(minute)
            if row is None:
                row = self.rows[minute] = [minute] + [-1] * len(self.column)
                heapq.heappush(self.open, minute)
            row[self.column[name]] = count
            self.newest = max(self.newest, minute)
        return self._take_below(self.newest - self.delay)

    def close(self) -> list[list[int]]:
        return self._take_below(self.newest + 1)

    def _take_below(self, limit):
        finished = []
        while self.open and self.open[0] < limit:
            finished.append(self.rows.pop(heapq.heappop(self.open)))
        return finished
