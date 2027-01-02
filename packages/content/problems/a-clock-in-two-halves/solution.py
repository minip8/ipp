from typing import Callable


class Solution:
    def readTime(self, readHigh: Callable[[], int], readLow: Callable[[], int]) -> int:
        """Returns a value that the 64-bit counter had at some moment during this call."""
        high = readHigh()
        while True:
            low = readLow()
            again = readHigh()
            if again == high:
                return high << 32 | low
            high = again  # the lower half ran over, so low may belong to either
