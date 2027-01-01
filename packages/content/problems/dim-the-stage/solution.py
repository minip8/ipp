import heapq


class Solution:
    def leastLight(self, lamps: list[int], presses: int) -> int:
        heap = [-b for b in lamps]  # heapq is a min-heap, so the values are negated
        heapq.heapify(heap)
        for _ in range(presses):
            brightest = -heap[0]
            if brightest == 0:
                break
            heapq.heapreplace(heap, -(brightest // 2))
        return -sum(heap)
