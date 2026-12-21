from typing import Callable


class Solution:
    def findLocalMinimum(self, n: int, at: Callable[[int], int]) -> int:
        # Invariant: [lo, hi] contains a local minimum (each end is below its outside neighbour).
        lo, hi = 0, n - 1
        while lo < hi:
            mid = (lo + hi) // 2
            if at(mid) < at(mid + 1):
                hi = mid
            else:
                lo = mid + 1
        return lo
