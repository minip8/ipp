from typing import Callable


class Solution:
    def findLeak(self, move: Callable[[str], bool], atLeak: Callable[[], bool]) -> bool:
        """move(d) tries to move one cell, d is "U", "D", "L" or "R". Returns whether the leak was found."""
        return False
