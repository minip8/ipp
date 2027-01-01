from typing import Callable


class DeferredArray:
    def __init__(self, values: list[int]):
        pass

    def map(self, fn: Callable[[int], int]) -> "DeferredArray":
        """Returns a new array without calling fn."""

    def find(self, value: int) -> int:
        """Returns the first position that holds value, or -1."""
        return -1
