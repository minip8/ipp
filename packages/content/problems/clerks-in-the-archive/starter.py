from typing import Callable, Protocol


class Request(Protocol):  # given: the tests pass objects with these methods
    def isDone(self) -> bool: ...
    def join(self) -> int: ...


class Solution:
    def totalPages(self, boxes: list[int], clerks: int,
                   start: Callable[[int, int], Request],
                   wait: Callable[[int], None]) -> int:
        return 0
