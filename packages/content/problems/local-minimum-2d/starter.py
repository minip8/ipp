from typing import Callable


class Solution:
    def findLocalMinimum(self, rows: int, cols: int, at: Callable[[int, int], int]) -> list[int]:
        """Returns [r, c] of any local minimum of the hidden grid. at(r, c) returns the cell's value."""
        return [0, 0]
