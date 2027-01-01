from heapq import heappop, heappush


class LaneKeeper:
    def __init__(self, lanes: list[int]):
        self.swimmers = {lane: {} for lane in lanes}  # lane -> its swimmers, in order of arrival
        self.lane = {}  # swimmer -> lane
        self.by_load = {0: sorted(lanes)}  # load -> heap of lanes; entries can be out of date

    def enter(self, swimmer: int) -> int:
        if swimmer not in self.lane:
            low = len(self.lane) // len(self.swimmers)
            self._add(swimmer, self._smallest(low))
        return self.lane[swimmer]

    def leave(self, swimmer: int) -> int:
        if swimmer not in self.lane:
            return -1
        low, lanes_above_low = divmod(len(self.lane), len(self.swimmers))
        left = self.lane.pop(swimmer)
        load = len(self.swimmers[left])
        del self.swimmers[left][swimmer]
        if load > low or lanes_above_low == 0:
            self._note(left)
            return -1
        fullest = self._smallest(low + 1)
        moved, _ = self.swimmers[fullest].popitem()
        self._note(fullest)
        self._add(moved, left)
        return moved

    def laneOf(self, swimmer: int) -> int:
        return self.lane.get(swimmer, -1)

    def swimmersIn(self, lane: int) -> list[int]:
        return list(self.swimmers[lane])

    def _add(self, swimmer: int, lane: int) -> None:
        self.swimmers[lane][swimmer] = True
        self.lane[swimmer] = lane
        self._note(lane)

    def _note(self, lane: int) -> None:
        heappush(self.by_load.setdefault(len(self.swimmers[lane]), []), lane)

    def _smallest(self, load: int) -> int:
        heap = self.by_load[load]
        while len(self.swimmers[heap[0]]) != load:
            heappop(heap)
        return heap[0]
