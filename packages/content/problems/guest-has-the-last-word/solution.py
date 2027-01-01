from heapq import heappop, heappush


class RoomSettings:
    def __init__(self, levels: list[str], ranks: list[int]):
        self.rank_of = dict(zip(levels, ranks))
        self.settings = {}  # key -> (rank -> value, heap of negated ranks, some of them removed)

    def create(self, level: str, key: str, value: str) -> bool:
        values, heap = self.settings.setdefault(key, ({}, []))
        rank = self.rank_of[level]
        if rank in values:
            return False
        values[rank] = value
        heappush(heap, -rank)
        return True

    def read(self, key: str) -> str:
        if key not in self.settings:
            return ""
        values, heap = self.settings[key]
        while -heap[0] not in values:
            heappop(heap)
        return values[-heap[0]]

    def update(self, level: str, key: str, value: str) -> bool:
        rank = self.rank_of[level]
        if key not in self.settings or rank not in self.settings[key][0]:
            return False
        self.settings[key][0][rank] = value
        return True

    def remove(self, level: str, key: str) -> bool:
        rank = self.rank_of[level]
        if key not in self.settings or rank not in self.settings[key][0]:
            return False
        values = self.settings[key][0]
        del values[rank]
        if not values:
            del self.settings[key]
        return True

    def listAll(self) -> list[list[str]]:
        return [[key, self.read(key)] for key in sorted(self.settings)]
