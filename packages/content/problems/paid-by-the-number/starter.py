from typing import Callable


class Shed:
    def __init__(self, me: int, sheds: int, weights: list[int],
                 send: Callable[[int, list[int]], None],
                 report: Callable[[int], None]):
        pass

    def start(self) -> None:
        """Called once in every shed, before any telegram arrives."""

    def receive(self, sender: int, numbers: list[int]) -> None:
        """A telegram has arrived."""
