import random


class Node:
    __slots__ = ("value", "copies", "next")

    def __init__(self, value: int, height: int, end: "Node | None"):
        self.value = value
        self.copies = 1
        self.next = [end] * height  # one link per lane


class SkipList:
    LANES = 16

    def __init__(self):
        end = Node(1 << 60, 0, None)  # larger than every value, so no lane needs a check for its end
        self.head = Node(-1, self.LANES, end)

    def _walk(self, value: int) -> list[Node]:
        """The last node with a smaller value, in every lane."""
        before = [self.head] * self.LANES
        node = self.head
        for lane in range(self.LANES - 1, -1, -1):
            after = node.next[lane]
            while after.value < value:
                node = after
                after = node.next[lane]
            before[lane] = node
        return before

    def add(self, value: int) -> None:
        before = self._walk(value)
        found = before[0].next[0]
        if found.value == value:
            found.copies += 1
            return
        height = 1
        while height < self.LANES and random.random() < 0.5:
            height += 1
        node = Node(value, height, None)
        for lane in range(height):
            node.next[lane] = before[lane].next[lane]
            before[lane].next[lane] = node

    def erase(self, value: int) -> bool:
        before = self._walk(value)
        node = before[0].next[0]
        if node.value != value:
            return False
        node.copies -= 1
        if node.copies == 0:
            for lane, after in enumerate(node.next):
                before[lane].next[lane] = after
        return True

    def search(self, value: int) -> bool:
        return self.atLeast(value) == value

    def atLeast(self, value: int) -> int:
        node = self._walk(value)[0].next[0]
        return node.value if node.next else -1  # only the end has no links
