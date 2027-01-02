from collections import deque
from typing import Callable


class Shredder:
    OUT = float("inf")

    def __init__(self, readers: int, shred: Callable[[int], None]):
        self.shred = shred
        self.epoch = 0  # written by the writer only
        self.since = [self.OUT] * readers  # the epoch in which each reader's present walk began
        self.retired = deque()  # (epoch, page)

    def enter(self, reader: int) -> None:
        self.since[reader] = self.epoch

    def leave(self, reader: int) -> None:
        self.since[reader] = self.OUT

    def retire(self, page: int) -> None:
        self.retired.append((self.epoch, page))
        self.epoch += 1  # walks that begin from now on have a larger number than this page

    def collect(self) -> None:
        oldest = min(self.since)
        while self.retired and self.retired[0][0] < oldest:
            self.shred(self.retired.popleft()[1])
