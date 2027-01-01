from typing import Callable


class Solution:
    def countSeeds(self, levels: list[int], peek: Callable[[list[int]], int]) -> int:
        if 0 in levels:
            return 0
        address = [0] * len(levels)
        total = 0
        while True:
            total += peek(address)
            d = len(levels) - 1
            while d >= 0 and address[d] == levels[d] - 1:
                address[d] = 0
                d -= 1
            if d < 0:
                return total
            address[d] += 1
