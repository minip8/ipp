from bisect import insort
from collections import deque

CALL = 4
SHUTTERS = 15


class StormCalls:
    def __init__(self):
        self.calls = {}  # house -> connected houses, sorted
        self.pairs = set()

    def addHouse(self, house: int) -> str:
        if house in self.calls:
            return "house exists"
        self.calls[house] = []
        return "ok"

    def connect(self, a: int, b: int) -> str:
        if a not in self.calls or b not in self.calls:
            return "unknown house"
        if a == b:
            return "same house"
        pair = (min(a, b), max(a, b))
        if pair in self.pairs:
            return "already connected"
        self.pairs.add(pair)
        insort(self.calls[a], b)
        insort(self.calls[b], a)
        return "ok"

    def warn(self, starts: list[int]) -> list[list[int]]:
        warned = {house: 0 for house in starts if house in self.calls}  # when the first call to it ends
        place = dict.fromkeys(self.calls, 0)
        free = deque((0, house) for house in warned)  # (minute, house looking for its next call)
        ready = []
        while free:
            now, house = free.popleft()
            calls, i = self.calls[house], place[house]
            while i < len(calls) and warned.get(calls[i], now + 1) <= now:
                i += 1
            if i == len(calls):
                ready.append((now + SHUTTERS, house))
                continue
            place[house] = i + 1
            free.append((now + CALL, house))
            if calls[i] not in warned:
                warned[calls[i]] = now + CALL
                free.append((now + CALL, calls[i]))
        ready.sort()
        return [[house, minute] for minute, house in ready]
