from bisect import bisect_right
from typing import Callable


class Shed:
    """Shed 0 asks "how many of yours are at most x?" and halves the range of possible weights each time."""

    def __init__(self, me: int, sheds: int, weights: list[int],
                 send: Callable[[int, list[int]], None],
                 report: Callable[[int], None]):
        self.me, self.sheds, self.send, self.report = me, sheds, send, report
        self.weights = sorted(weights)
        # Only shed 0 uses the rest. The answer is always in low..high.
        self.low, self.high = -10**9, 10**9
        self.place = None  # position of the middle weight; unknown until the first round is over

    def start(self) -> None:
        if self.me == 0:
            self._ask(self.high)  # every weight is at most this: the first round counts them all

    def receive(self, sender: int, numbers: list[int]) -> None:
        if self.me != 0:
            self.send(0, [bisect_right(self.weights, numbers[0])])
            return
        self.count += numbers[0]
        self.waiting -= 1
        self._next()

    def _ask(self, x: int) -> None:
        self.x = x
        self.count = bisect_right(self.weights, x)
        self.waiting = self.sheds - 1
        for other in range(1, self.sheds):
            self.send(other, [x])
        self._next()

    def _next(self) -> None:
        if self.waiting > 0:
            return
        if self.place is None:
            self.place = (self.count + 1) // 2
        elif self.count >= self.place:
            self.high = self.x
        else:
            self.low = self.x + 1
        if self.low == self.high:
            self.report(self.low)
        else:
            self._ask((self.low + self.high) // 2)
