from typing import Callable


class DeferredArray:
    def __init__(self, values: list[int]):
        self.parent = None
        self.fn = None
        self.length = len(values)
        self.known = list(values)  # results for positions 0, 1, ... as far as computed

    def map(self, fn: Callable[[int], int]) -> "DeferredArray":
        child = DeferredArray([])
        child.parent = self
        child.fn = fn
        child.length = self.length
        return child

    def _at(self, i: int) -> int:
        missing = []
        node = self
        while len(node.known) <= i:
            missing.append(node)
            node = node.parent
        v = node.known[i]
        for node in reversed(missing):
            v = node.fn(v)
            node.known.append(v)
        return v

    def find(self, value: int) -> int:
        for i in range(self.length):
            if self._at(i) == value:
                return i
        return -1
