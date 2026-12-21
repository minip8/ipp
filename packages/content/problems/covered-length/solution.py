class Solution:
    def coveredLength(self, intervals: list[list[int]]) -> int:
        total = 0
        cur_start = cur_end = None
        for start, end in sorted(intervals):
            if cur_end is None or start > cur_end:
                if cur_end is not None:
                    total += cur_end - cur_start
                cur_start, cur_end = start, end
            else:
                cur_end = max(cur_end, end)
        return total + cur_end - cur_start
