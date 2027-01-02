from typing import Callable


class Solution:
    def findSheep(self, n: int, listen: Callable[[int], int]) -> int:
        lo, hi, here = 0, n, 0  # the sheep is at a post from lo to hi
        listen(here)
        while lo < hi:
            # The mirror image of the last place: the middle of the two is the middle of lo..hi.
            total = lo + hi
            there = total - here
            heard = listen(there)
            if heard == 0:
                return total // 2
            if (heard > 0) == (there > here):  # nearer to the right one of the two
                lo = total // 2 + 1
            else:
                hi = (total - 1) // 2
            here = there
        return lo
