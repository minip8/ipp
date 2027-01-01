from collections import deque
from heapq import heappop, heappush

GONE, TOP, REST = 0, 1, 2


class ColdStore:
    def __init__(self, size: int, drop: int):
        self.size = size
        self.drop = drop
        self.values = []  # every reading by its number
        self.part = []  # by number: GONE, TOP (one of the `drop` largest) or REST
        self.candidates = deque()  # numbers, with values from large to small
        self.top = []  # heap of (value, number), smallest first
        self.rest = []  # heap of (-value, number), largest first
        self.top_count = self.rest_count = 0  # without the readings that are gone
        self.sum = self.rest_sum = 0

    def record(self, value: int) -> None:
        number = len(self.values)
        if number >= self.size:
            self._remove(number - self.size)
        self.values.append(value)
        self.part.append(TOP)
        self.sum += value
        while self.candidates and self.values[self.candidates[-1]] <= value:
            self.candidates.pop()
        self.candidates.append(number)
        heappush(self.top, (value, number))
        self.top_count += 1
        if self.top_count > self.drop:
            smallest, moved = self._pop(self.top)
            heappush(self.rest, (-smallest, moved))
            self.part[moved] = REST
            self.top_count -= 1
            self.rest_count += 1
            self.rest_sum += smallest

    def highest(self) -> int:
        return self.values[self.candidates[0]]

    def average(self) -> int:
        return self.sum // (self.top_count + self.rest_count)

    def steadyAverage(self) -> int:
        return self.rest_sum // self.rest_count if self.rest_count else 0

    def _remove(self, number: int) -> None:
        value, part = self.values[number], self.part[number]
        self.part[number] = GONE
        self.sum -= value
        if self.candidates[0] == number:
            self.candidates.popleft()
        if part == REST:
            self.rest_count -= 1
            self.rest_sum -= value
            return
        self.top_count -= 1
        if self.rest_count:
            negative, moved = self._pop(self.rest)
            heappush(self.top, (-negative, moved))
            self.part[moved] = TOP
            self.rest_count -= 1
            self.top_count += 1
            self.rest_sum += negative

    def _pop(self, heap: list[tuple[int, int]]) -> tuple[int, int]:
        while True:
            item = heappop(heap)
            if self.part[item[1]] != GONE:
                return item
