from bisect import bisect_right
from typing import List

OFF, HEATING, FAULT = 0, 1, 2


class SaunaStove:
    def __init__(self, firstBit: int, width: int, table: List[List[int]], coldBelow: int, hotAbove: int, steady: int):
        self.firstBit = firstBit
        self.width = width
        self.table = table
        self.readings = [r for r, _ in table]
        self.coldBelow = coldBelow
        self.hotAbove = hotAbove
        self.steady = steady
        self.state = OFF
        self.wanted = OFF  # where the last `count` frames want to go
        self.count = 0
        self.temperature = 0

    def _reading(self, data: List[int]) -> int:
        word = 0
        for i, byte in enumerate(data):
            word |= byte << (8 * i)
        field = word >> self.firstBit & ((1 << self.width) - 1)
        return field - (1 << self.width) if field >> (self.width - 1) else field

    def _convert(self, r: int) -> int:
        i = bisect_right(self.readings, r)
        if i == 0:
            return self.table[0][1]
        if i == len(self.table):
            return self.table[-1][1]
        (r0, t0), (r1, t1) = self.table[i - 1], self.table[i]
        return t0 + (t1 - t0) * (r - r0) // (r1 - r0)

    def _wish(self, broken: bool) -> int:
        if self.state == FAULT:
            return FAULT if broken else OFF
        if broken:
            return FAULT
        if self.state == OFF:
            return HEATING if self.temperature < self.coldBelow else OFF
        return OFF if self.temperature > self.hotAbove else HEATING

    def frame(self, bytes: List[int]) -> List[int]:
        r = self._reading(bytes)
        broken = r == -(1 << (self.width - 1))
        if not broken:
            self.temperature = self._convert(r)

        wish = self._wish(broken)
        if wish == self.state:
            self.count = 0
        else:
            self.count = self.count + 1 if wish == self.wanted else 1
        self.wanted = wish
        if self.count == self.steady:
            self.state = wish
            self.count = 0
        return [self.temperature, self.state]
