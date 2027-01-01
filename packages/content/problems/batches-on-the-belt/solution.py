from typing import Callable


class Solution:
    def countBatches(self, n: int, read: Callable[[int], int]) -> int:
        count = start = 0
        while start < n:
            count += 1
            number = read(start)
            # Gallop: jar `same` is in this batch; stop when jar `start + step` is not.
            same, step = start, 1
            while start + step < n and read(start + step) == number:
                same = start + step
                step *= 2
            end = min(start + step, n)
            while end - same > 1:
                mid = (same + end) // 2
                if read(mid) == number:
                    same = mid
                else:
                    end = mid
            start = end
        return count
