from typing import Callable


class Solution:
    def findLocalMinimum(self, rows: int, cols: int, at: Callable[[int, int], int]) -> list[int]:
        lo, hi = 0, cols - 1
        while True:
            j = (lo + hi) // 2
            r, v = 0, at(0, j)
            for i in range(1, rows):
                x = at(i, j)
                if x < v:
                    r, v = i, x
            if j > 0 and at(r, j - 1) < v:
                hi = j - 1
            elif j < cols - 1 and at(r, j + 1) < v:
                lo = j + 1
            else:
                return [r, j]
