import heapq


class Solution:
    def tankLevels(self, logs: list[list[list[int]]]) -> list[int]:
        heap = [(log[0][0], pipe, 0) for pipe, log in enumerate(logs) if log]
        heapq.heapify(heap)
        level = 0
        levels = []
        while heap:
            _, pipe, at = heap[0]
            log = logs[pipe]
            level += log[at][1]
            levels.append(level)
            if at + 1 < len(log):
                heapq.heapreplace(heap, (log[at + 1][0], pipe, at + 1))
            else:
                heapq.heappop(heap)
        return levels
