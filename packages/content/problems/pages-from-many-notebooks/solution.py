from bisect import bisect_left, bisect_right
from heapq import heapify, heappop, heapreplace


class SightingPages:
    def __init__(self, notebooks: list[list[int]]):
        self.books = notebooks

    def _resume_at(self, w: int, after: list[int]) -> int:
        if not after:
            return 0
        minute, watcher, line = after
        if w == watcher:
            return line + 1
        # Lower watchers come before the cursor within its minute, higher ones after it.
        return (bisect_right if w < watcher else bisect_left)(self.books[w], minute)

    def page(self, after: list[int], size: int) -> list[list[int]]:
        heap = []
        for w, book in enumerate(self.books):
            line = self._resume_at(w, after)
            if line < len(book):
                heap.append((book[line], w, line))
        heapify(heap)
        out = []
        while heap and len(out) < size:
            minute, w, line = heap[0]
            out.append([minute, w, line])
            if line + 1 < len(self.books[w]):
                heapreplace(heap, (self.books[w][line + 1], w, line + 1))
            else:
                heappop(heap)
        return out
