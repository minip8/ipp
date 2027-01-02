import threading
from typing import Callable


class Solution:
    def pairUp(self, first: Callable, second: Callable, limit: int, emit: Callable[[int, int], None]) -> None:
        """Calls emit(a, b) for every a from the first wire and b from the second with |a - b| < limit.

        first() and second() wait for the next reading r (with r.value), and return None at the end.
        """
