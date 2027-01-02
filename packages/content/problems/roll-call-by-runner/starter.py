from typing import Callable


class Camp:
    def __init__(self, me: int, parent: int, children: list[int],
                 send: Callable[[int, str], None],
                 remind: Callable[[int], None],
                 report: Callable[[str, str], None]):
        pass

    def ask(self, question: str) -> None:
        """Only in camp 0: somebody asks "count" or "shape"."""

    def receive(self, sender: int, text: str) -> None:
        """A runner has arrived from the parent or a child."""

    def wake(self) -> None:
        """A reminder is due."""
