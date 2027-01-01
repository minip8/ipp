from collections import defaultdict, deque


class Solution:
    def columns(self, left: list[int], right: list[int]) -> list[list[int]]:
        found = defaultdict(list)
        first = last = 0
        queue = deque([(0, 0)])
        while queue:
            lantern, column = queue.popleft()
            found[column].append(lantern)
            first, last = min(first, column), max(last, column)
            if left[lantern] != -1:
                queue.append((left[lantern], column - 1))
            if right[lantern] != -1:
                queue.append((right[lantern], column + 1))
        return [found[c] for c in range(first, last + 1)]
