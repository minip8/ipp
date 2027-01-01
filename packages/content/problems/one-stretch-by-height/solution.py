class Solution:
    def bestRow(self, heights: list[int], k: int) -> list[int]:
        n = len(heights)
        shorter = [n] * n  # next position with a shorter singer
        open_ = []
        for i, h in enumerate(heights):
            while open_ and heights[open_[-1]] > h:
                shorter[open_.pop()] = i
            open_.append(i)
        best = start = 0
        while start + k <= n:
            p, end = start, start + k
            while p < end and shorter[p] >= end:
                p += 1
            if p == end:
                return heights  # already in order
            best = start
            start = p + 1  # starts up to p change position p or an earlier one
        return heights[:best] + sorted(heights[best:best + k]) + heights[best + k:]
