from bisect import bisect_left, bisect_right, insort
from collections import deque


class RadioDesk:
    def __init__(self, silence: int):
        self.silence = silence
        self.last = 0  # who got the previous job
        self.heard = {}  # enlisted rider -> latest call, None while not reachable
        self.reachable = []  # sorted
        self.calls = deque()  # (time, rider), oldest first

    def enlist(self, rider: int) -> bool:
        if rider in self.heard:
            return False
        self.heard[rider] = None
        return True

    def callIn(self, rider: int, time: int) -> bool:
        if rider not in self.heard:
            return False
        if self.heard[rider] is None:
            insort(self.reachable, rider)
        self.heard[rider] = time
        self.calls.append((time, rider))
        return True

    def assign(self, time: int) -> int:
        while self.calls and self.calls[0][0] < time - self.silence:
            at, rider = self.calls.popleft()
            if self.heard[rider] == at:  # no later call
                self.heard[rider] = None
                del self.reachable[bisect_left(self.reachable, rider)]
        if not self.reachable:
            return -1
        i = bisect_right(self.reachable, self.last)
        self.last = self.reachable[i if i < len(self.reachable) else 0]
        return self.last
