from collections import deque


class RoundRobinIterator:
    def __init__(self, lists: list[list[int]]):
        self.lists = lists
        self.cursors = deque((i, 0) for i, lst in enumerate(lists) if lst)  # (list, position)

    def hasNext(self) -> bool:
        return bool(self.cursors)

    def peek(self) -> int:
        i, pos = self.cursors[0]
        return self.lists[i][pos]

    def next(self) -> int:
        i, pos = self.cursors.popleft()
        if pos + 1 < len(self.lists[i]):
            self.cursors.append((i, pos + 1))
        return self.lists[i][pos]
