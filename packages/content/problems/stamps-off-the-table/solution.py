from collections import Counter


class Solution:
    def bestWorth(self, stamps: list[int]) -> int:
        copies = Counter(stamps)
        # Over the values up to `last`: the best total, and the best total without taking `last`.
        best = without = 0
        last = -1
        for value in sorted(copies):
            before = without if value == last + 1 else best
            best, without = max(best, before + value * copies[value]), best
            last = value
        return best
