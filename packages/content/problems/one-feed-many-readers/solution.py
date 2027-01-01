from typing import Iterator


class Node:
    __slots__ = ("state", "value", "next")

    def __init__(self):
        self.state = "empty"  # then "value" or "end"
        self.value = None
        self.next = None


class Reader:
    def __init__(self, source: Iterator["Value"], node: Node):
        self.source = source
        self.node = node  # the one to read next

    def __iter__(self):
        return self

    def __next__(self):
        node = self.node
        if node.state == "empty":
            try:
                node.value = next(self.source)
                node.state = "value"
                node.next = Node()
            except StopIteration:
                node.state = "end"
        if node.state == "end":
            raise StopIteration
        self.node = node.next
        return node.value


def fanOut(source: Iterator["Value"], n: int) -> list[Iterator["Value"]]:
    first = Node()
    return [Reader(source, first) for _ in range(n)]
