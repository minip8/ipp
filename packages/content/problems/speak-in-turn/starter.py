import threading
from typing import Callable


class Turns:
    def __init__(self, n: int, last: int):
        pass

    def run(self, id: int, say: Callable[[int], None]) -> None:
        """Called once by each thread. Calls say(k) for every k up to last with k % n == id, in turn."""
