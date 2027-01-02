from typing import Callable


class Shredder:
    def __init__(self, readers: int, shred: Callable[[int], None]):
        pass

    def enter(self, reader: int) -> None:
        """Called by the reader's own thread."""

    def leave(self, reader: int) -> None:
        """Called by the reader's own thread."""

    def retire(self, page: int) -> None:
        """Called by the writer, who has just taken the page out of the list."""

    def collect(self) -> None:
        """Called by the writer: shreds every retired page that nobody can be standing on."""
