import threading
from collections import deque
from typing import Callable


class Wire:
    def __init__(self):
        self.window = deque()  # readings that may still be in a pair
        self.last = None
        self.ended = False


class Solution:
    def pairUp(self, first: Callable, second: Callable, limit: int, emit: Callable[[int, int], None]) -> None:
        moved = threading.Condition()

        def listen(source, mine, other, report):
            def wanted():
                """If the last value is `limit` or more ahead of the other wire, the next one has no partner yet."""
                return mine.last is None or other.last is not None and mine.last < other.last + limit

            while True:
                with moved:
                    while not wanted() and not other.ended:
                        moved.wait()
                    if not wanted():
                        break
                r = source()
                if r is None:
                    break
                with moved:
                    v = mine.last = r.value
                    while other.window and other.window[0].value <= v - limit:
                        other.window.popleft()
                    for o in other.window:
                        if o.value >= v + limit:
                            break
                        report(v, o.value)
                    o = None  # a local variable holds a reading too
                    if not other.ended and (other.last is None or other.last + 1 < v + limit):
                        mine.window.append(r)
                    moved.notify()
                r = None
            with moved:
                mine.ended = True
                moved.notify()

        one, two = Wire(), Wire()
        helper = threading.Thread(target=listen, args=(second, two, one, lambda b, a: emit(a, b)), daemon=True)
        helper.start()
        listen(first, one, two, emit)
        helper.join()
